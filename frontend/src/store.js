export const authStore = {
  token: localStorage.getItem("hms-token") || "",
  user: JSON.parse(localStorage.getItem("hms-user") || "null"),
  setSession(token, user) {
    this.token = token;
    this.user = user;
    localStorage.setItem("hms-token", token);
    localStorage.setItem("hms-user", JSON.stringify(user));
  },
  clear() {
    this.token = "";
    this.user = null;
    localStorage.removeItem("hms-token");
    localStorage.removeItem("hms-user");
  },
};
