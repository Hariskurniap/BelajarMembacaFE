import "@fontsource-variable/baloo-2";
import "@fontsource/andika/400.css";
import "@fontsource/andika/700.css";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "./App.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(<RouterProvider router={router} />);
