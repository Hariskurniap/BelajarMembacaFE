import { create, ScalarType } from "@bufbuild/protobuf";
import { MethodOptions_IdempotencyLevel as Idempotency } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, createClient } from "@connectrpc/connect";
import { createGrpcWebTransport } from "@connectrpc/connect-web";
import { useCallback, useEffect, useState } from "react";
import { Belajar } from "./gen/belajar_pb.js";

/**
 * Komunikasi dengan backend lewat gRPC-Web, pesan biner Protobuf. Skemanya: BE/app/rpc/belajar.proto.
 *
 * rpc("getProgress", { child_id: 1 }) memanggil RPC GetProgress dan mengembalikan objek biasa
 * dengan nama field seperti di skema (snake_case). Field yang tidak diisi menjadi null.
 */

export const LOGGED_OUT = "sesi-berakhir";

const client = createClient(Belajar, createGrpcWebTransport({ baseUrl: "/rpc", useBinaryFormat: true }));

// RPC akun: 401 dari sini tidak berarti sesi berakhir di tengah jalan.
const AUTH = new Set(["login", "register", "me", "logout"]);

// Kode gRPC -> status HTTP yang sudah dipakai halaman (misalnya e.status === 404).
const STATUS = {
  [Code.InvalidArgument]: 422,
  [Code.Unauthenticated]: 401,
  [Code.PermissionDenied]: 403,
  [Code.NotFound]: 404,
  [Code.AlreadyExists]: 409,
  [Code.FailedPrecondition]: 409,
  [Code.ResourceExhausted]: 429,
  [Code.Internal]: 500,
};

// ---------- Konverter (pasangan BE/app/rpc/convert.py) ----------

const isListWrapper = (desc) =>
  /(List|Map)$/.test(desc.name) && desc.fields.length === 1 && desc.fields[0].name === "values";
const isChoice = (desc) =>
  desc.name.endsWith("Value") && desc.oneofs.length === 1 && desc.oneofs[0].fields.length === desc.fields.length;

/** Pesan Protobuf -> objek biasa. */
export function toPlain(desc, msg) {
  if (isListWrapper(desc)) return fieldToPlain(desc.fields[0], msg.values);
  if (isChoice(desc)) {
    const { case: name, value } = msg[desc.oneofs[0].localName];
    if (name === undefined) return null;
    const field = desc.fields.find((f) => f.localName === name);
    return field.fieldKind === "message" ? toPlain(field.message, value) : value;
  }
  const out = {};
  for (const field of desc.fields) out[field.name] = fieldToPlain(field, msg[field.localName]);
  return out;
}

function fieldToPlain(field, value) {
  switch (field.fieldKind) {
    case "list":
      return field.listKind === "message" ? value.map((v) => toPlain(field.message, v)) : [...value];
    case "map":
      return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, field.mapKind === "message" ? toPlain(field.message, v) : v]),
      );
    case "message":
      return value === undefined ? null : toPlain(field.message, value);
    default:
      return value ?? null;
  }
}

/** Objek biasa -> isi pesan untuk create(). Field yang tidak dikenal ditolak supaya salah ketik ketahuan. */
export function fromPlain(desc, value) {
  if (isListWrapper(desc)) return { values: fieldFromPlain(desc.fields[0], value) };
  if (isChoice(desc)) {
    if (value === null || value === undefined) return {};
    const field = desc.fields.find((f) =>
      f.fieldKind === "message" ? typeof value === "object" : f.scalar === ScalarType.STRING ? typeof value === "string" : typeof value === "number",
    );
    if (!field) throw new Error(`${desc.typeName} tidak bisa memuat ${JSON.stringify(value)}`);
    return { [desc.oneofs[0].localName]: { case: field.localName, value: single(field, field.message, value) } };
  }
  const init = {};
  for (const [key, item] of Object.entries(value ?? {})) {
    const field = desc.fields.find((f) => f.name === key);
    if (!field) throw new Error(`${desc.typeName} tidak punya field ${key}`);
    if (item !== null && item !== undefined) init[field.localName] = fieldFromPlain(field, item);
  }
  return init;
}

function fieldFromPlain(field, value) {
  switch (field.fieldKind) {
    case "list":
      return value.map((v) => single(field, field.listKind === "message" ? field.message : null, v));
    case "map":
      return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, single(field, field.mapKind === "message" ? field.message : null, v)]),
      );
    case "message":
      return fromPlain(field.message, value);
    default:
      return single(field, null, value);
  }
}

function single(field, message, value) {
  if (message) return fromPlain(message, value);
  if (field.scalar === ScalarType.STRING || field.scalar === ScalarType.BOOL) return value;
  // Angka dari alamat halaman (useParams) berupa teks.
  const number = typeof value === "string" ? Number(value) : value;
  if (!Number.isInteger(number)) throw new Error(`${field.name} harus bilangan bulat, bukan ${JSON.stringify(value)}`);
  return number;
}

// ---------- Panggilan ----------

const method = (name) => {
  const found = Belajar.method[name];
  if (!found) throw new Error(`RPC ${name} tidak ada di belajar.proto`);
  return found;
};
const isRead = (name) => method(name).idempotency === Idempotency.NO_SIDE_EFFECTS;

// Hasil RPC baca terakhir, supaya halaman yang pernah dibuka tampil seketika lalu diperbarui diam-diam.
const cache = new Map();
// RPC baca yang sedang berjalan: panggilan yang sama pada saat bersamaan cukup dikirim sekali.
const pending = new Map();
const keyOf = (name, params, round = 0) => `${name}:${JSON.stringify(params)}#${round}`;

function failure(name, e) {
  const err = ConnectError.from(e);
  const status = STATUS[err.code];
  if (!status) return Object.assign(new Error("Tidak bisa terhubung ke server. Periksa koneksi, lalu coba lagi."), { status: 0 });
  if (status === 401) {
    cache.clear();
    if (!AUTH.has(name)) window.dispatchEvent(new Event(LOGGED_OUT));
  }
  const message = status === 500 ? "Server sedang bermasalah. Coba lagi sebentar lagi." : err.rawMessage;
  return Object.assign(new Error(message), { status });
}

async function send(name, params) {
  const desc = method(name);
  const request = create(desc.input, fromPlain(desc.input, params));
  try {
    return toPlain(desc.output, await client[name](request));
  } catch (e) {
    throw failure(name, e);
  }
}

/** Panggil satu RPC. `round` membedakan panggilan yang sama yang sengaja diulang (misalnya soal baru). */
export async function rpc(name, params = {}, { round = 0 } = {}) {
  if (!isRead(name)) {
    try {
      return await send(name, params);
    } finally {
      // Data berubah (atau akun berganti): jangan tampilkan simpanan lama lagi.
      cache.clear();
      pending.clear();
    }
  }
  const key = keyOf(name, params, round);
  if (!pending.has(key)) {
    const promise = send(name, params).then((data) => {
      if (pending.get(key) === promise) cache.set(key, data);
      return data;
    });
    const done = () => pending.get(key) === promise && pending.delete(key);
    promise.then(done, done);
    pending.set(key, promise);
  }
  return pending.get(key);
}

/** Mulai mengambil lebih awal supaya halaman berikutnya tidak menunggu. Kegagalan diabaikan. */
export function prefetch(name, params = {}) {
  if (!cache.has(keyOf(name, params))) rpc(name, params).catch(() => {});
}

/**
 * Ambil data saat halaman dibuka; `params` null berarti tidak mengambil. `reload` mengambil ulang tanpa mengosongkan layar.
 * Data yang pernah diambil langsung ditampilkan sambil diambil ulang. `cache: false` untuk soal yang harus selalu baru;
 * `round` yang berubah mengambil soal baru.
 */
export function useRpc(name, params, { cache: cached = true, round = 0 } = {}) {
  const key = params ? keyOf(name, params, round) : null;
  const [state, setState] = useState({ key: null, data: null, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!key) return; // null = tidak perlu mengambil apa pun
    let active = true;
    rpc(name, params, { round }).then(
      (data) => active && setState({ key, data, error: null }),
      (error) => active && setState({ key, data: null, error }),
    );
    return () => {
      active = false;
    };
  }, [key, tick]); // eslint-disable-line react-hooks/exhaustive-deps -- key sudah memuat name, params, dan round

  const reload = useCallback(() => setTick((t) => t + 1), []);
  if (state.key === key) return { data: state.data, error: state.error, reload };
  return { data: cached && key ? (cache.get(key) ?? null) : null, error: null, reload };
}
