const USER_KEY = "user";

localStorage.removeItem("accessToken");
localStorage.removeItem("refreshToken");

export const getStoredUser = () => {
  const rawUser = localStorage.getItem(USER_KEY);

  if (!rawUser || rawUser === "undefined") {
    return null;
  }

  try {
    return JSON.parse(rawUser);
  } catch {
    return null;
  }
};

export const setStoredSession = (user) => {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const clearStoredSession = () => {
  localStorage.removeItem(USER_KEY);
};
