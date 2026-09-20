import { createBrowserRouter } from "react-router-dom";

import Home from "../Pages/Home";
import Login from "../Pages/Login";
import Register from "../Pages/Register";
import Users from "../Pages/Users";

export const router = createBrowserRouter([
    {
        path: "/",
        element: <Home />
    },
    {

        path: "/Login",
        element: <Login />

    },
    {

        path: "/register",
        element: <Register />

    },
    {

        path: "/users",
        element: <Users />

    },



]);