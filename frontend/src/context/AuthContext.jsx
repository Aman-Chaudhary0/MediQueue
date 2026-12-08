/* eslint-disable react-refresh/only-export-components */

import React, { createContext, useState, useEffect } from "react";
import { refreshAccessToken } from "../api/axiosConfig.js";
import {
  clearStoredSession,
  getStoredUser,
  setStoredSession,
} from "../api/tokenStorage.js";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const hydrateAuth = async () => {
      const storedUser = getStoredUser();

      try {
        const response = await refreshAccessToken();
        const currentUser = response?.user || storedUser;
        if (currentUser) {
          setStoredSession(currentUser);
          setUser(currentUser);
          setIsAuthenticated(true);
        } else {
          clearStoredSession();
          setUser(null);
          setIsAuthenticated(false);
        }
      } catch (error) {
        if (error.response?.status === 409 && storedUser) {
          setUser(storedUser);
          setIsAuthenticated(true);
        } else {
          clearStoredSession();
          setUser(null);
          setIsAuthenticated(false);
        }
      } finally {
        setLoading(false);
      }
    };

    hydrateAuth();
  }, []);

  const login = (userData) => {
    setUser(userData);
    setIsAuthenticated(true);
    setStoredSession(userData);
  };

  const logout = () => {
    setUser(null);
    setIsAuthenticated(false);
    clearStoredSession();
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, isAuthenticated, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook to use auth context
export const useAuth = () => {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};
