import { createApp } from "https://unpkg.com/vue@3/dist/vue.esm-browser.prod.js";

import { apiFetch } from "./api.js";
import { authStore } from "./store.js";
import { AdminPanel } from "./components/admin-panel.js";
import { AppNavbar } from "./components/app-navbar.js";
import { AuthView } from "./components/auth-view.js";
import { DoctorPanel } from "./components/doctor-panel.js";
import { PatientPanel } from "./components/patient-panel.js";


createApp({
  components: {
    AdminPanel,
    AppNavbar,
    AuthView,
    DoctorPanel,
    PatientPanel,
  },
  data() {
    return {
      authStore,
      busy: false,
      errorMessage: "",
      successMessage: "",
      activeView: "dashboard",
      departments: [],
      doctors: [],
      patients: [],
      appointments: [],
      availability: [],
      exports: [],
      notifications: [],
      adminDashboard: {},
      adminSearch: {
        doctors: "",
        patients: "",
        appointments: "",
      },
      adminPatientHistory: [],
      adminHistoryPatient: null,
      doctorDashboard: {},
      doctorHistory: [],
      doctorHistoryPatientId: null,
      patientDashboard: {},
      pollTimerId: null,
    };
  },
  computed: {
    token() {
      return this.authStore.token;
    },
    user() {
      return this.authStore.user;
    },
  },
  methods: {
    setError(message) {
      this.errorMessage = message;
      this.successMessage = "";
    },
    setSuccess(message) {
      this.successMessage = message;
      this.errorMessage = "";
    },
    clearFeedback() {
      this.errorMessage = "";
      this.successMessage = "";
    },
    async handleLogin(form) {
      this.busy = true;
      this.clearFeedback();
      try {
        const response = await apiFetch("/auth/login", {
          method: "POST",
          body: JSON.stringify(form),
        });
        this.authStore.setSession(response.data.token, response.data.user);
        this.activeView = "dashboard";
        await this.bootstrapApp();
        this.setSuccess("Login successful");
      } catch (error) {
        this.setError(error.message);
      } finally {
        this.busy = false;
      }
    },
    async handleRegister(form) {
      this.busy = true;
      this.clearFeedback();
      try {
        const response = await apiFetch("/auth/register", {
          method: "POST",
          body: JSON.stringify(form),
        });
        this.authStore.setSession(response.data.token, response.data.user);
        this.activeView = "dashboard";
        await this.bootstrapApp();
        this.setSuccess("Registration successful");
      } catch (error) {
        this.setError(error.message);
      } finally {
        this.busy = false;
      }
    },
    async bootstrapApp() {
      if (!this.token) return;
      const me = await apiFetch("/auth/me", {}, this.token);
      this.authStore.setSession(this.token, me.data);
      await this.loadSharedData();
      await this.loadRoleData();
      await this.loadNotifications();
      this.ensurePolling();
    },
    async loadSharedData() {
      const [departmentsResponse, doctorsResponse] = await Promise.all([
        apiFetch("/departments"),
        apiFetch("/doctors"),
      ]);
      this.departments = departmentsResponse.data;
      this.doctors = doctorsResponse.data;
    },
    async loadRoleData() {
      if (!this.user) return;
      if (this.user.role === "admin") {
        await this.loadAdminData();
      } else if (this.user.role === "doctor") {
        const [dashboardResponse, appointmentsResponse, availabilityResponse] = await Promise.all([
          apiFetch("/doctor/dashboard", {}, this.token),
          apiFetch("/doctor/appointments", {}, this.token),
          apiFetch("/doctor/availability", {}, this.token),
        ]);
        this.doctorDashboard = dashboardResponse.data;
        this.appointments = appointmentsResponse.data;
        this.availability = availabilityResponse.data;
      } else if (this.user.role === "patient") {
        const [dashboardResponse, appointmentsResponse, exportsResponse] = await Promise.all([
          apiFetch("/patient/dashboard", {}, this.token),
          apiFetch("/patient/appointments", {}, this.token),
          apiFetch("/patient/exports", {}, this.token),
        ]);
        this.patientDashboard = dashboardResponse.data;
        this.appointments = appointmentsResponse.data;
        this.exports = exportsResponse.data;
      }
    },
    buildSearchPath(path, search) {
      if (!search) {
        return path;
      }
      return `${path}?search=${encodeURIComponent(search)}`;
    },
    async loadAdminData() {
      const [dashboardResponse, doctorsResponse, patientsResponse, appointmentsResponse] = await Promise.all([
        apiFetch("/admin/dashboard", {}, this.token),
        apiFetch(this.buildSearchPath("/admin/doctors", this.adminSearch.doctors), {}, this.token),
        apiFetch(this.buildSearchPath("/admin/patients", this.adminSearch.patients), {}, this.token),
        apiFetch(this.buildSearchPath("/admin/appointments", this.adminSearch.appointments), {}, this.token),
      ]);
      this.adminDashboard = dashboardResponse.data;
      this.doctors = doctorsResponse.data;
      this.patients = patientsResponse.data;
      this.appointments = appointmentsResponse.data;
    },
    async loadNotifications() {
      if (!this.token) return;
      const response = await apiFetch("/auth/notifications", {}, this.token);
      this.notifications = response.data;
    },
    async dismissNotification(notificationId) {
      try {
        await apiFetch(`/auth/notifications/${notificationId}`, {
          method: "DELETE",
        }, this.token);
        this.notifications = this.notifications.filter((item) => item.id !== notificationId);
        this.setSuccess("Notification closed");
      } catch (error) {
        this.setError(error.message);
      }
    },
    clearPolling() {
      if (this.pollTimerId) {
        clearInterval(this.pollTimerId);
        this.pollTimerId = null;
      }
    },
    ensurePolling() {
      this.clearPolling();
      if (!this.user) return;
      this.pollTimerId = window.setInterval(async () => {
        try {
          await this.loadNotifications();
          if (this.user?.role === "patient") {
            const hasPendingExport = (this.exports || []).some((item) =>
              ["Queued", "Processing"].includes(item.status)
            );
            if (hasPendingExport) {
              await this.loadRoleData();
            }
          }
        } catch (_error) {
        }
      }, 5000);
    },
    async refreshCurrentView() {
      try {
        await this.bootstrapApp();
      } catch (error) {
        this.setError(error.message);
      }
    },
    switchView(view) {
      this.activeView = view;
    },
    logout() {
      this.clearPolling();
      this.authStore.clear();
      this.activeView = "dashboard";
      this.clearFeedback();
      this.notifications = [];
      this.adminPatientHistory = [];
      this.adminHistoryPatient = null;
      this.doctorHistory = [];
    },
    async searchAdmin(section, value) {
      this.adminSearch = {
        ...this.adminSearch,
        [section]: value,
      };
      try {
        await this.loadAdminData();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async clearAdminSearch(section) {
      await this.searchAdmin(section, "");
    },
    async loadAdminPatientHistory(patientId) {
      try {
        const response = await apiFetch(`/admin/patients/${patientId}/history`, {}, this.token);
        this.adminHistoryPatient = response.data.patient;
        this.adminPatientHistory = response.data.appointments;
        this.activeView = "patient-history";
        this.setSuccess("Patient treatment history loaded");
      } catch (error) {
        this.setError(error.message);
      }
    },
    async saveDoctor(form) {
      try {
        if (form.id) {
          await apiFetch(`/admin/doctors/${form.id}`, {
            method: "PUT",
            body: JSON.stringify(form),
          }, this.token);
          this.setSuccess("Doctor updated");
        } else {
          await apiFetch("/admin/doctors", {
            method: "POST",
            body: JSON.stringify(form),
          }, this.token);
          this.setSuccess("Doctor created");
        }
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async blacklistDoctor(userId) {
      try {
        await apiFetch(`/admin/doctors/${userId}/blacklist`, { method: "POST" }, this.token);
        this.setSuccess("Doctor blacklisted");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async activateDoctor(userId) {
      try {
        await apiFetch(`/admin/doctors/${userId}/activate`, { method: "POST" }, this.token);
        this.setSuccess("Doctor activated");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async deleteDoctor(userId) {
      try {
        await apiFetch(`/admin/doctors/${userId}`, { method: "DELETE" }, this.token);
        this.setSuccess("Doctor deleted");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async blacklistPatient(userId) {
      try {
        await apiFetch(`/admin/patients/${userId}/blacklist`, { method: "POST" }, this.token);
        this.setSuccess("Patient blacklisted");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async activatePatient(userId) {
      try {
        await apiFetch(`/admin/patients/${userId}/activate`, { method: "POST" }, this.token);
        this.setSuccess("Patient activated");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async deletePatient(userId) {
      try {
        await apiFetch(`/admin/patients/${userId}`, { method: "DELETE" }, this.token);
        this.setSuccess("Patient deleted");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async runDailyReminders() {
      try {
        await apiFetch("/admin/jobs/daily-reminders", { method: "POST" }, this.token);
        this.setSuccess("Daily reminder job queued");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async runMonthlyReports() {
      try {
        await apiFetch("/admin/jobs/monthly-reports", { method: "POST" }, this.token);
        this.setSuccess("Monthly report job queued");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async saveAvailability(slots) {
      try {
        await apiFetch("/doctor/availability", {
          method: "PUT",
          body: JSON.stringify({ slots }),
        }, this.token);
        this.setSuccess("Availability updated");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async updateAppointmentStatus(appointmentId, status) {
      try {
        await apiFetch(`/doctor/appointments/${appointmentId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }, this.token);
        this.setSuccess("Appointment status updated");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async saveTreatment(form) {
      try {
        await apiFetch(`/doctor/appointments/${form.appointment_id}/treatment`, {
          method: "PUT",
          body: JSON.stringify(form),
        }, this.token);
        this.setSuccess("Treatment saved");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async loadPatientHistory(patientId) {
      try {
        const response = await apiFetch(`/doctor/patients/${patientId}/history`, {}, this.token);
        this.doctorHistory = response.data;
        this.doctorHistoryPatientId = patientId;
        this.activeView = "history";
        this.setSuccess("Patient history loaded");
      } catch (error) {
        this.setError(error.message);
      }
    },
    async bookAppointment(form) {
      try {
        await apiFetch("/patient/appointments", {
          method: "POST",
          body: JSON.stringify(form),
        }, this.token);
        this.setSuccess("Appointment booked");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async cancelAppointment(appointmentId) {
      try {
        await apiFetch(`/patient/appointments/${appointmentId}`, {
          method: "PUT",
          body: JSON.stringify({ action: "cancel" }),
        }, this.token);
        this.setSuccess("Appointment cancelled");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async rescheduleAppointment(form) {
      try {
        await apiFetch(`/patient/appointments/${form.appointment_id}`, {
          method: "PUT",
          body: JSON.stringify(form),
        }, this.token);
        this.setSuccess("Appointment rescheduled");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async saveProfile(form) {
      try {
        await apiFetch("/patient/profile", {
          method: "PUT",
          body: JSON.stringify(form),
        }, this.token);
        this.setSuccess("Profile updated");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async startExport() {
      try {
        await apiFetch("/patient/exports", { method: "POST" }, this.token);
        this.setSuccess("CSV export started");
        await this.refreshCurrentView();
      } catch (error) {
        this.setError(error.message);
      }
    },
    async downloadExport(exportJobId) {
      try {
        const response = await fetch(`/api/patient/exports/${exportJobId}/download`, {
          headers: {
            Authorization: `Bearer ${this.token}`,
          },
        });
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || "Download failed");
        }
        const blob = await response.blob();
        const disposition = response.headers.get("Content-Disposition") || "";
        const match = disposition.match(/filename="?([^"]+)"?/i);
        const fileName = match ? match[1] : `export-${exportJobId}.csv`;
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        this.setSuccess("Export downloaded");
      } catch (error) {
        this.setError(error.message);
      }
    },
  },
  async mounted() {
    if (this.token) {
      try {
        await this.bootstrapApp();
      } catch (error) {
        this.logout();
        this.setError(error.message);
      }
    }
  },
  beforeUnmount() {
    this.clearPolling();
  },
  template: `
    <div>
      <auth-view
        v-if="!user"
        :busy="busy"
        :error-message="errorMessage"
        @login="handleLogin"
        @register="handleRegister"
      />
      <template v-else>
        <app-navbar
          :user="user"
          :notifications="notifications"
          :active-view="activeView"
          @logout="logout"
          @switch="switchView"
          @refresh-notifications="loadNotifications"
        />
        <div class="container-fluid px-4 pt-4">
          <div v-if="successMessage" class="alert alert-success">{{ successMessage }}</div>
          <div v-if="errorMessage" class="alert alert-danger">{{ errorMessage }}</div>
          <div class="card dashboard-section mb-4">
            <div class="card-body">
              <div class="d-flex justify-content-between align-items-center mb-3">
                <h2 class="h5 mb-0">Notifications</h2>
                <button class="btn btn-sm btn-outline-primary" @click="loadNotifications">Refresh</button>
              </div>
              <div v-if="notifications.length === 0" class="text-secondary">No notifications yet.</div>
              <ul v-else class="list-group list-group-flush">
                <li v-for="notification in notifications.slice(0, 5)" :key="notification.id" class="list-group-item px-0">
                  <div class="d-flex justify-content-between align-items-start gap-3">
                    <div>
                      <div class="fw-semibold">{{ notification.title }}</div>
                      <div class="small text-secondary">{{ notification.message }}</div>
                    </div>
                    <button
                      class="btn-close"
                      type="button"
                      aria-label="Close"
                      @click="dismissNotification(notification.id)"
                    ></button>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <admin-panel
          v-if="user.role === 'admin'"
          :active-view="activeView"
          :dashboard="adminDashboard"
          :doctors="doctors"
          :patients="patients"
          :appointments="appointments"
          :departments="departments"
          :search-filters="adminSearch"
          :patient-history="adminPatientHistory"
          :history-patient="adminHistoryPatient"
          @refresh="refreshCurrentView"
          @save-doctor="saveDoctor"
          @blacklist-doctor="blacklistDoctor"
          @activate-doctor="activateDoctor"
          @delete-doctor="deleteDoctor"
          @blacklist-patient="blacklistPatient"
          @activate-patient="activatePatient"
          @delete-patient="deletePatient"
          @search-doctors="searchAdmin('doctors', $event)"
          @search-patients="searchAdmin('patients', $event)"
          @search-appointments="searchAdmin('appointments', $event)"
          @clear-search="clearAdminSearch"
          @view-patient-history="loadAdminPatientHistory"
          @run-daily-reminders="runDailyReminders"
          @run-monthly-reports="runMonthlyReports"
          @switch-view="switchView"
        />

        <div v-if="user.role === 'doctor' && activeView === 'history'" class="container-fluid px-4 pb-4">
          <div class="card dashboard-section">
            <div class="card-body">
              <div class="d-flex justify-content-between align-items-center mb-3">
                <h2 class="h5 mb-0">Patient History for ID {{ doctorHistoryPatientId }}</h2>
                <button class="btn btn-sm btn-outline-secondary" @click="activeView = 'dashboard'">Back</button>
              </div>
              <div class="table-responsive">
                <table class="table table-sm">
                  <thead><tr><th>Date</th><th>Time</th><th>Doctor</th><th>Status</th><th>Diagnosis</th><th>Prescription</th><th>Notes</th></tr></thead>
                  <tbody>
                    <tr v-for="appointment in doctorHistory" :key="appointment.id">
                      <td>{{ appointment.appointment_date }}</td>
                      <td>{{ appointment.appointment_time }}</td>
                      <td>{{ appointment.doctor_name }}</td>
                      <td>{{ appointment.status }}</td>
                      <td>{{ appointment.treatment?.diagnosis || '-' }}</td>
                      <td>{{ appointment.treatment?.prescription || '-' }}</td>
                      <td>{{ appointment.treatment?.notes || '-' }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <doctor-panel
          v-else-if="user.role === 'doctor'"
          :active-view="activeView"
          :dashboard="doctorDashboard"
          :appointments="appointments"
          :availability="availability"
          @save-availability="saveAvailability"
          @update-status="updateAppointmentStatus"
          @save-treatment="saveTreatment"
          @load-history="loadPatientHistory"
        />

        <patient-panel
          v-if="user.role === 'patient'"
          :active-view="activeView"
          :user="user"
          :dashboard="patientDashboard"
          :doctors="doctors"
          :appointments="appointments"
          :exports="exports"
          @book-appointment="bookAppointment"
          @cancel-appointment="cancelAppointment"
          @download-export="downloadExport"
          @reschedule-appointment="rescheduleAppointment"
          @save-profile="saveProfile"
          @start-export="startExport"
        />
      </template>
    </div>
  `,
}).mount("#app");
