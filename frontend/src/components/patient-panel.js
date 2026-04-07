export const PatientPanel = {
  props: {
    activeView: String,
    user: Object,
    dashboard: Object,
    doctors: Array,
    appointments: Array,
    exports: Array,
  },
  emits: [
    "book-appointment",
    "cancel-appointment",
    "download-export",
    "reschedule-appointment",
    "save-profile",
    "start-export",
  ],
  data() {
    return {
      bookingForm: {
        doctor_id: "",
        appointment_date: "",
        appointment_time: "",
        reason: "",
        symptoms: "",
      },
      rescheduleForm: {
        appointment_id: "",
        appointment_date: "",
        appointment_time: "",
        reason: "",
        symptoms: "",
      },
      profileForm: {
        full_name: "",
        email: "",
        contact_number: "",
        age: "",
        gender: "",
        address: "",
        blood_group: "",
        emergency_contact: "",
      },
    };
  },
  watch: {
    user: {
      immediate: true,
      handler(value) {
        if (!value) return;
        this.profileForm = {
          full_name: value.full_name || "",
          email: value.email || "",
          contact_number: value.contact_number || "",
          age: value.patient_profile?.age || "",
          gender: value.patient_profile?.gender || "",
          address: value.patient_profile?.address || "",
          blood_group: value.patient_profile?.blood_group || "",
          emergency_contact: value.patient_profile?.emergency_contact || "",
        };
      },
    },
  },
  methods: {
    pickAppointment(appointment) {
      this.rescheduleForm = {
        appointment_id: appointment.id,
        appointment_date: appointment.appointment_date,
        appointment_time: appointment.appointment_time,
        reason: appointment.reason,
        symptoms: appointment.symptoms,
      };
    },
  },
  template: `
    <div class="container-fluid px-4 py-4">
      <div v-if="activeView === 'dashboard'" class="row g-4">
        <div class="col-lg-6">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Upcoming Appointments</h2>
              <div class="table-responsive">
                <table class="table table-sm">
                  <thead><tr><th>Date</th><th>Time</th><th>Doctor</th><th>Status</th></tr></thead>
                  <tbody>
                    <tr v-for="appointment in dashboard?.upcoming_appointments || []" :key="appointment.id">
                      <td>{{ appointment.appointment_date }}</td>
                      <td>{{ appointment.appointment_time }}</td>
                      <td>{{ appointment.doctor_name }}</td>
                      <td>{{ appointment.status }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        <div class="col-lg-6">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Export Treatments</h2>
              <p class="text-secondary">Trigger an async CSV export of your complete treatment history.</p>
              <button class="btn btn-primary mb-3" @click="$emit('start-export')">Start CSV Export</button>
              <ul class="list-group list-group-flush">
                <li v-for="job in exports" :key="job.id" class="list-group-item px-0 d-flex justify-content-between">
                  <span>Export #{{ job.id }} - {{ job.status }}</span>
                  <button
                    v-if="job.file_name"
                    class="btn btn-sm btn-outline-success"
                    @click="$emit('download-export', job.id)"
                  >
                    Download
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'directory'" class="row g-4">
        <div class="col-lg-5">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Book Appointment</h2>
              <form @submit.prevent="$emit('book-appointment', { ...bookingForm })">
                <select v-model="bookingForm.doctor_id" class="form-select mb-2" required>
                  <option value="">Select doctor</option>
                  <option v-for="doctor in doctors" :key="doctor.id" :value="doctor.id">
                    {{ doctor.full_name }} - {{ doctor.doctor_profile?.specialization }}
                  </option>
                </select>
                <input v-model="bookingForm.appointment_date" type="date" class="form-control mb-2" required>
                <input v-model="bookingForm.appointment_time" type="time" class="form-control mb-2" required>
                <input v-model="bookingForm.reason" class="form-control mb-2" placeholder="Reason" required>
                <textarea v-model="bookingForm.symptoms" class="form-control mb-3" rows="3" placeholder="Symptoms"></textarea>
                <button class="btn btn-primary w-100">Book Appointment</button>
              </form>
            </div>
          </div>
        </div>
        <div class="col-lg-7">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Doctor Directory</h2>
              <div v-for="doctor in doctors" :key="doctor.id" class="border rounded-3 p-3 mb-3">
                <div class="d-flex justify-content-between align-items-start">
                  <div>
                    <h3 class="h6 mb-1">{{ doctor.full_name }}</h3>
                    <div class="text-secondary">{{ doctor.doctor_profile?.specialization }} - {{ doctor.doctor_profile?.department_name }}</div>
                    <p class="small mt-2 mb-2">{{ doctor.doctor_profile?.bio }}</p>
                  </div>
                  <span class="badge text-bg-light">Fee Rs {{ doctor.doctor_profile?.consultation_fee }}</span>
                </div>
                <div class="small text-secondary">Availability</div>
                <div class="d-flex flex-wrap gap-2 mt-2">
                  <span v-for="slot in doctor.availability" :key="slot.id" class="badge text-bg-primary">
                    {{ slot.available_date }} {{ slot.start_time }}-{{ slot.end_time }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'appointments'" class="row g-4">
        <div class="col-lg-7">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">My Appointments</h2>
              <div class="table-responsive">
                <table class="table table-sm">
                  <thead><tr><th>ID</th><th>Date</th><th>Time</th><th>Doctor</th><th>Status</th><th></th></tr></thead>
                  <tbody>
                    <tr v-for="appointment in appointments" :key="appointment.id">
                      <td>{{ appointment.id }}</td>
                      <td>{{ appointment.appointment_date }}</td>
                      <td>{{ appointment.appointment_time }}</td>
                      <td>{{ appointment.doctor_name }}</td>
                      <td>{{ appointment.status }}</td>
                      <td class="text-end">
                        <button v-if="appointment.status === 'Booked'" class="btn btn-sm btn-outline-secondary me-2" @click="pickAppointment(appointment)">Reschedule</button>
                        <button v-if="appointment.status === 'Booked'" class="btn btn-sm btn-outline-danger" @click="$emit('cancel-appointment', appointment.id)">Cancel</button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        <div class="col-lg-5">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Reschedule Appointment</h2>
              <form @submit.prevent="$emit('reschedule-appointment', { ...rescheduleForm })">
                <input v-model="rescheduleForm.appointment_id" type="number" class="form-control mb-2" placeholder="Appointment ID" required>
                <input v-model="rescheduleForm.appointment_date" type="date" class="form-control mb-2" required>
                <input v-model="rescheduleForm.appointment_time" type="time" class="form-control mb-2" required>
                <input v-model="rescheduleForm.reason" class="form-control mb-2" placeholder="Reason">
                <textarea v-model="rescheduleForm.symptoms" class="form-control mb-3" rows="3" placeholder="Symptoms"></textarea>
                <button class="btn btn-primary w-100">Reschedule</button>
              </form>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'history'" class="card dashboard-section">
        <div class="card-body">
          <h2 class="h5">Treatment History</h2>
          <div v-if="(dashboard?.appointment_history || []).length === 0" class="text-secondary">
            No treatment history is available yet.
          </div>
          <div v-else class="table-responsive">
            <table class="table table-sm">
              <thead><tr><th>Date</th><th>Doctor</th><th>Diagnosis</th><th>Prescription</th><th>Notes</th></tr></thead>
              <tbody>
                <tr v-for="appointment in dashboard?.appointment_history || []" :key="appointment.id">
                  <td>{{ appointment.appointment_date }}</td>
                  <td>{{ appointment.doctor_name }}</td>
                  <td>{{ appointment.treatment?.diagnosis || '-' }}</td>
                  <td>{{ appointment.treatment?.prescription || '-' }}</td>
                  <td>{{ appointment.treatment?.notes || '-' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'profile'" class="card dashboard-section">
        <div class="card-body">
          <h2 class="h5">Profile</h2>
          <form @submit.prevent="$emit('save-profile', { ...profileForm })" class="row g-3">
            <div class="col-md-6"><input v-model="profileForm.full_name" class="form-control" placeholder="Full name"></div>
            <div class="col-md-6"><input v-model="profileForm.email" type="email" class="form-control" placeholder="Email"></div>
            <div class="col-md-6"><input v-model="profileForm.contact_number" class="form-control" placeholder="Contact number"></div>
            <div class="col-md-6"><input v-model="profileForm.age" type="number" class="form-control" placeholder="Age"></div>
            <div class="col-md-6"><input v-model="profileForm.gender" class="form-control" placeholder="Gender"></div>
            <div class="col-md-6"><input v-model="profileForm.blood_group" class="form-control" placeholder="Blood group"></div>
            <div class="col-12"><input v-model="profileForm.address" class="form-control" placeholder="Address"></div>
            <div class="col-12"><input v-model="profileForm.emergency_contact" class="form-control" placeholder="Emergency contact"></div>
            <div class="col-12"><button class="btn btn-primary">Save Profile</button></div>
          </form>
        </div>
      </div>
    </div>
  `,
};
