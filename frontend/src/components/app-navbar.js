export const AppNavbar = {
  props: {
    user: Object,
    notifications: Array,
    activeView: String,
  },
  emits: ["logout", "switch", "refresh-notifications"],
  computed: {
    unreadCount() {
      return (this.notifications || []).filter((item) => !item.is_read).length;
    },
    navItems() {
      const role = this.user?.role;
      if (role === "admin") {
        return [
          { key: "dashboard", label: "Dashboard" },
          { key: "doctors", label: "Doctors" },
          { key: "patients", label: "Patients" },
          { key: "appointments", label: "Appointments" },
        ];
      }
      if (role === "doctor") {
        return [
          { key: "dashboard", label: "Dashboard" },
          { key: "availability", label: "Availability" },
          { key: "appointments", label: "Appointments" },
          { key: "history", label: "Patient History" },
        ];
      }
      return [
        { key: "dashboard", label: "Dashboard" },
        { key: "directory", label: "Doctors" },
        { key: "appointments", label: "Appointments" },
        { key: "history", label: "Treatment History" },
        { key: "profile", label: "Profile" },
      ];
    },
  },
  template: `
    <nav class="navbar navbar-expand-lg bg-white border-bottom shadow-sm">
      <div class="container-fluid px-4">
        <a class="navbar-brand fw-bold text-primary brand-wrap" href="#">
          <img src="/images/hospital_logo.png" alt="Hospital logo" class="site-logo">
          <span>ELEGANT CARE HOSPITAL</span>
        </a>
        <div class="d-flex align-items-center gap-3 ms-auto">
          <ul class="nav nav-pills">
            <li v-for="item in navItems" :key="item.key" class="nav-item">
              <button
                class="nav-link"
                :class="{ active: activeView === item.key }"
                @click="$emit('switch', item.key)"
              >
                {{ item.label }}
              </button>
            </li>
          </ul>
          <button class="btn btn-light position-relative" @click="$emit('refresh-notifications')">
            Notifications
            <span v-if="unreadCount" class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
              {{ unreadCount }}
            </span>
          </button>
          <div class="text-end">
            <div class="fw-semibold">{{ user?.full_name }}</div>
            <small class="text-secondary text-uppercase">{{ user?.role }}</small>
          </div>
          <button class="btn btn-outline-danger" @click="$emit('logout')">Logout</button>
        </div>
      </div>
    </nav>
  `,
};
