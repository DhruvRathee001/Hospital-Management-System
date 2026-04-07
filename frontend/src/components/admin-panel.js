export const AdminPanel = {
  props: {
    activeView: String,
    dashboard: Object,
    doctors: Array,
    patients: Array,
    appointments: Array,
    departments: Array,
    searchFilters: Object,
    patientHistory: Array,
    historyPatient: Object,
  },
  emits: [
    "refresh",
    "save-doctor",
    "blacklist-doctor",
    "activate-doctor",
    "delete-doctor",
    "blacklist-patient",
    "activate-patient",
    "delete-patient",
    "run-daily-reminders",
    "run-monthly-reports",
    "search-doctors",
    "search-patients",
    "search-appointments",
    "clear-search",
    "view-patient-history",
    "switch-view",
  ],
  data() {
    return {
      doctorForm: {
        id: null,
        username: "",
        email: "",
        password: "",
        full_name: "",
        contact_number: "",
        department_id: "",
        specialization: "",
        bio: "",
        years_experience: 1,
        consultation_fee: 500,
      },
      doctorSearch: "",
      patientSearch: "",
      appointmentSearch: "",
    };
  },
  watch: {
    searchFilters: {
      immediate: true,
      handler(value) {
        this.doctorSearch = value?.doctors || "";
        this.patientSearch = value?.patients || "";
        this.appointmentSearch = value?.appointments || "";
      },
    },
  },
  methods: {
    editDoctor(doctor) {
      this.doctorForm = {
        id: doctor.id,
        username: doctor.username,
        email: doctor.email,
        password: "",
        full_name: doctor.full_name,
        contact_number: doctor.contact_number,
        department_id: doctor.doctor_profile?.department_id || "",
        specialization: doctor.doctor_profile?.specialization || "",
        bio: doctor.doctor_profile?.bio || "",
        years_experience: doctor.doctor_profile?.years_experience || 1,
        consultation_fee: doctor.doctor_profile?.consultation_fee || 500,
      };
    },
    resetDoctorForm() {
      this.doctorForm = {
        id: null,
        username: "",
        email: "",
        password: "",
        full_name: "",
        contact_number: "",
        department_id: "",
        specialization: "",
        bio: "",
        years_experience: 1,
        consultation_fee: 500,
      };
    },
    submitDoctor() {
      this.$emit("save-doctor", { ...this.doctorForm });
      this.resetDoctorForm();
    },
    searchDoctors() {
      this.$emit("search-doctors", this.doctorSearch.trim());
    },
    searchPatients() {
      this.$emit("search-patients", this.patientSearch.trim());
    },
    searchAppointments() {
      this.$emit("search-appointments", this.appointmentSearch.trim());
    },
  },
  template: `
    <div class="container-fluid px-4 py-4">
      <div v-if="activeView === 'dashboard'" class="row g-4">
        <div class="col-md-4">
          <div class="card dashboard-section"><div class="card-body">
            <div class="text-secondary">Doctors</div>
            <div class="display-6 fw-bold">{{ dashboard?.total_doctors || 0 }}</div>
          </div></div>
        </div>
        <div class="col-md-4">
          <div class="card dashboard-section"><div class="card-body">
            <div class="text-secondary">Patients</div>
            <div class="display-6 fw-bold">{{ dashboard?.total_patients || 0 }}</div>
          </div></div>
        </div>
        <div class="col-md-4">
          <div class="card dashboard-section"><div class="card-body">
            <div class="text-secondary">Appointments</div>
            <div class="display-6 fw-bold">{{ dashboard?.total_appointments || 0 }}</div>
          </div></div>
        </div>
        <div class="col-12">
          <div class="card dashboard-section">
            <div class="card-body d-flex flex-wrap gap-3 align-items-center">
              <div>
                <h2 class="h5 mb-1">Scheduled Jobs</h2>
                <div class="text-secondary small">Use these for demoing Celery workflows without waiting for the schedule.</div>
              </div>
              <button class="btn btn-outline-primary" @click="$emit('run-daily-reminders')">Run Daily Reminder Job</button>
              <button class="btn btn-outline-success" @click="$emit('run-monthly-reports')">Run Monthly Report Job</button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'doctors'" class="row g-4">
        <div class="col-lg-4">
          <div class="card dashboard-section">
            <div class="card-body">
              <div class="d-flex justify-content-between align-items-center mb-3">
                <h2 class="h5 mb-0">{{ doctorForm.id ? 'Update Doctor' : 'Add Doctor' }}</h2>
                <button class="btn btn-sm btn-outline-secondary" @click="resetDoctorForm">Clear</button>
              </div>
              <form @submit.prevent="submitDoctor">
                <input v-model="doctorForm.full_name" class="form-control mb-2" placeholder="Full name" required>
                <input v-model="doctorForm.username" class="form-control mb-2" placeholder="Username" :disabled="!!doctorForm.id" required>
                <input v-model="doctorForm.email" type="email" class="form-control mb-2" placeholder="Email" required>
                <input v-model="doctorForm.password" type="password" class="form-control mb-2" :placeholder="doctorForm.id ? 'New password (optional)' : 'Password'" :required="!doctorForm.id">
                <input v-model="doctorForm.contact_number" class="form-control mb-2" placeholder="Contact number" required>
                <select v-model="doctorForm.department_id" class="form-select mb-2" required>
                  <option value="">Select department</option>
                  <option v-for="department in departments" :key="department.id" :value="department.id">{{ department.name }}</option>
                </select>
                <input v-model="doctorForm.specialization" class="form-control mb-2" placeholder="Specialization" required>
                <textarea v-model="doctorForm.bio" class="form-control mb-2" rows="3" placeholder="Bio"></textarea>
                <div class="row g-2">
                  <div class="col">
                    <input v-model="doctorForm.years_experience" type="number" min="1" class="form-control" placeholder="Experience">
                  </div>
                  <div class="col">
                    <input v-model="doctorForm.consultation_fee" type="number" min="0" class="form-control" placeholder="Fee">
                  </div>
                </div>
                <button class="btn btn-primary w-100 mt-3">{{ doctorForm.id ? 'Update Doctor' : 'Add Doctor' }}</button>
              </form>
            </div>
          </div>
        </div>
        <div class="col-lg-8">
          <div class="card dashboard-section">
            <div class="card-body">
              <div class="d-flex justify-content-between align-items-center mb-3">
                <h2 class="h5 mb-0">Doctors</h2>
                <button class="btn btn-sm btn-outline-primary" @click="$emit('refresh')">Refresh</button>
              </div>
              <div class="input-group mb-3">
                <input
                  v-model="doctorSearch"
                  class="form-control"
                  placeholder="Search by name, specialization, department, email, or phone"
                  @keyup.enter="searchDoctors"
                >
                <button class="btn btn-outline-primary" @click="searchDoctors">Search</button>
                <button class="btn btn-outline-secondary" @click="doctorSearch = ''; $emit('clear-search', 'doctors')">Clear</button>
              </div>
              <div class="table-responsive">
                <table class="table table-sm align-middle">
                  <thead>
                    <tr><th>Name</th><th>Specialization</th><th>Department</th><th>Status</th><th></th></tr>
                  </thead>
                  <tbody>
                    <tr v-for="doctor in doctors" :key="doctor.id">
                      <td>{{ doctor.full_name }}</td>
                      <td>{{ doctor.doctor_profile?.specialization }}</td>
                      <td>{{ doctor.doctor_profile?.department_name }}</td>
                      <td><span class="badge" :class="doctor.active ? 'text-bg-success' : 'text-bg-danger'">{{ doctor.active ? 'Active' : 'Blacklisted' }}</span></td>
                      <td class="text-end">
                        <button class="btn btn-sm btn-outline-secondary me-2" @click="editDoctor(doctor)">Edit</button>
                        <button
                          v-if="doctor.active"
                          class="btn btn-sm btn-outline-warning me-2"
                          @click="$emit('blacklist-doctor', doctor.id)"
                        >
                          Blacklist
                        </button>
                        <button
                          v-else
                          class="btn btn-sm btn-outline-success me-2"
                          @click="$emit('activate-doctor', doctor.id)"
                        >
                          Activate
                        </button>
                        <button class="btn btn-sm btn-outline-danger" @click="$emit('delete-doctor', doctor.id)">Delete</button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'patients'" class="card dashboard-section">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h2 class="h5 mb-0">Patients</h2>
            <button class="btn btn-sm btn-outline-primary" @click="$emit('refresh')">Refresh</button>
          </div>
          <div class="input-group mb-3">
            <input
              v-model="patientSearch"
              class="form-control"
              placeholder="Search by ID, name, username, email, phone, or blood group"
              @keyup.enter="searchPatients"
            >
            <button class="btn btn-outline-primary" @click="searchPatients">Search</button>
            <button class="btn btn-outline-secondary" @click="patientSearch = ''; $emit('clear-search', 'patients')">Clear</button>
          </div>
          <div class="table-responsive">
            <table class="table table-sm">
              <thead>
                <tr><th>ID</th><th>Name</th><th>Contact</th><th>Age</th><th>Gender</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                <tr v-for="patient in patients" :key="patient.id">
                  <td>{{ patient.id }}</td>
                  <td>{{ patient.full_name }}</td>
                  <td>{{ patient.contact_number }}</td>
                  <td>{{ patient.patient_profile?.age }}</td>
                  <td>{{ patient.patient_profile?.gender }}</td>
                  <td><span class="badge" :class="patient.active ? 'text-bg-success' : 'text-bg-danger'">{{ patient.active ? 'Active' : 'Blacklisted' }}</span></td>
                  <td class="text-end">
                    <button class="btn btn-sm btn-outline-primary me-2" @click="$emit('view-patient-history', patient.id)">History</button>
                    <button
                      v-if="patient.active"
                      class="btn btn-sm btn-outline-warning me-2"
                      @click="$emit('blacklist-patient', patient.id)"
                    >
                      Blacklist
                    </button>
                    <button
                      v-else
                      class="btn btn-sm btn-outline-success me-2"
                      @click="$emit('activate-patient', patient.id)"
                    >
                      Activate
                    </button>
                    <button class="btn btn-sm btn-outline-danger" @click="$emit('delete-patient', patient.id)">Delete</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'appointments'" class="card dashboard-section">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h2 class="h5 mb-0">All Appointments</h2>
            <button class="btn btn-sm btn-outline-primary" @click="$emit('refresh')">Refresh</button>
          </div>
          <div class="input-group mb-3">
            <input
              v-model="appointmentSearch"
              class="form-control"
              placeholder="Search by patient, doctor, department, status, date, time, or reason"
              @keyup.enter="searchAppointments"
            >
            <button class="btn btn-outline-primary" @click="searchAppointments">Search</button>
            <button class="btn btn-outline-secondary" @click="appointmentSearch = ''; $emit('clear-search', 'appointments')">Clear</button>
          </div>
          <div class="table-responsive">
            <table class="table table-sm">
              <thead>
                <tr><th>Date</th><th>Time</th><th>Doctor</th><th>Patient</th><th>Status</th><th>Department</th><th>Reason</th></tr>
              </thead>
              <tbody>
                <tr v-for="appointment in appointments" :key="appointment.id">
                  <td>{{ appointment.appointment_date }}</td>
                  <td>{{ appointment.appointment_time }}</td>
                  <td>{{ appointment.doctor_name }}</td>
                  <td>{{ appointment.patient_name }}</td>
                  <td>{{ appointment.status }}</td>
                  <td>{{ appointment.department }}</td>
                  <td>{{ appointment.reason }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'patient-history'" class="card dashboard-section">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <div>
              <h2 class="h5 mb-1">Complete Patient Treatment History</h2>
              <div class="text-secondary small">
                {{ historyPatient?.full_name }} (ID {{ historyPatient?.id }}) - {{ historyPatient?.contact_number }}
              </div>
            </div>
            <button class="btn btn-sm btn-outline-secondary" @click="$emit('switch-view', 'patients')">Back to Patients</button>
          </div>
          <div v-if="patientHistory.length === 0" class="text-secondary">
            No treatment or appointment history found for this patient.
          </div>
          <div v-else class="table-responsive">
            <table class="table table-sm">
              <thead>
                <tr><th>Date</th><th>Time</th><th>Doctor</th><th>Status</th><th>Diagnosis</th><th>Prescription</th><th>Notes</th><th>Follow-up</th></tr>
              </thead>
              <tbody>
                <tr v-for="appointment in patientHistory" :key="appointment.id">
                  <td>{{ appointment.appointment_date }}</td>
                  <td>{{ appointment.appointment_time }}</td>
                  <td>{{ appointment.doctor_name }}</td>
                  <td>{{ appointment.status }}</td>
                  <td>{{ appointment.treatment?.diagnosis || '-' }}</td>
                  <td>{{ appointment.treatment?.prescription || '-' }}</td>
                  <td>{{ appointment.treatment?.notes || '-' }}</td>
                  <td>{{ appointment.treatment?.follow_up_date || '-' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `,
};
