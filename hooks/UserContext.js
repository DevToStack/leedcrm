"use client";
import { createContext, useContext } from "react";

const UserContext = createContext(null);

export function UserProvider({ user, children }) {
    return (
        <UserContext.Provider value={{ user, ready: true }}>
            {children}
        </UserContext.Provider>
    );
}

export function useUser() {
    return useContext(UserContext);
}