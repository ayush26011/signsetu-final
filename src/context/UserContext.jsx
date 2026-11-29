import React, { createContext, useContext, useState, useEffect } from 'react';

const UserContext = createContext();

export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('signsetu-user');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  useEffect(() => {
    localStorage.setItem('signsetu-user', JSON.stringify(user));
  }, [user]);

  // Sync latest avatar & profile from MongoDB Atlas on load/mount
  useEffect(() => {
    if (user?.email) {
      fetch(`/api/auth/profile?email=${encodeURIComponent(user.email)}`)
        .then(res => res.json())
        .then(data => {
          if (data?.user?.avatar && data.user.avatar !== user.avatar) {
            setUser(prev => ({
              ...prev,
              ...data.user,
              profileImage: data.user.avatar
            }));
          }
        })
        .catch(() => {});
    }
  }, [user?.email]);

  const login = (userData) => {
    setUser((prev) => ({
      ...(prev || {}),
      ...userData
    }));
  };

  const logout = () => {
    localStorage.removeItem('signsetu-user');
    sessionStorage.removeItem('signsetu-token');
    setUser(null);
  };

  const updateUser = (data) => {
    setUser(prev => ({
      ...prev,
      ...data
    }));
  };

  return (
    <UserContext.Provider value={{ user, login, logout, updateUser }}>
      {children}
    </UserContext.Provider>
  );
};
