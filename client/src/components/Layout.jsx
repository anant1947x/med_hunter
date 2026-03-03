import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import { Toaster } from "react-hot-toast";

export default function Layout() {
  return (
    <>
      <Toaster position="top-right" />
      <Navbar />
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
