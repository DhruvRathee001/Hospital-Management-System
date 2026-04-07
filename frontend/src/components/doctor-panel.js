export const DoctorPanel = {
  props: {
    activeView: String,
    dashboard: Object,
    appointments: Array,
    availability: Array,
  },
  emits: ["save-availability", "update-status", "save-treatment", "load-history"],
  data() {
    return {
      availabilityText: "",
      treatmentForm: {
        appointment_id: "",
        diagnosis: "",
        prescription: "",
        notes: "",
        follow_up_date: "",
      },
      historyPatientId: "",
    };
  },
  methods: {
    submitAvailability() {
      const slots = this.availabilityText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [available_date, start_time, end_time] = line.split(",");
          return { available_date, start_time, end_time };
        });
      this.$emit("save-availability", slots);
    },
    openTreatment(appointment) {
      this.treatmentForm = {
        appointment_id: appointment.id,
        diagnosis: appointment.treatment?.diagnosis || "",
        prescription: appointment.treatment?.prescription || "",
        notes: appointment.treatment?.notes || "",
        follow_up_date: appointment.treatment?.follow_up_date || "",
      };
    },
  },
  template: `
    <div class="container-fluid px-4 py-4">
      <div v-if="activeView === 'dashboard'" class="row g-4">
        <div class="col-lg-6">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Today's Appointments</h2>
              <ul class="list-group list-group-flush">
                <li v-for="appointment in dashboard?.today_appointments || []" :key="appointment.id" class="list-group-item px-0">
                  {{ appointment.appointment_time }} - {{ appointment.patient_name }} ({{ appointment.status }})
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div class="col-lg-6">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Assigned Patients</h2>
              <ul class="list-group list-group-flush">
                <li v-for="patient in dashboard?.patients || []" :key="patient.id" class="list-group-item px-0 d-flex justify-content-between">
                  <span>{{ patient.full_name }}</span>
                  <button class="btn btn-sm btn-outline-primary" @click="$emit('load-history', patient.id)">History</button>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div class="col-12">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Upcoming Appointments This Week</h2>
              <div v-if="!(dashboard?.week_appointments || []).length" class="text-secondary">
                No upcoming appointments in the next 7 days.
              </div>
              <div v-else class="table-responsive">
                <table class="table table-sm">
                  <thead><tr><th>Date</th><th>Time</th><th>Patient</th><th>Status</th></tr></thead>
                  <tbody>
                    <tr v-for="appointment in dashboard?.week_appointments || []" :key="appointment.id">
                      <td>{{ appointment.appointment_date }}</td>
                      <td>{{ appointment.appointment_time }}</td>
                      <td>{{ appointment.patient_name }}</td>
                      <td>{{ appointment.status }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'availability'" class="row g-4">
        <div class="col-lg-5">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Update Next 7 Days Availability</h2>
              <p class="text-secondary small">One slot per line: <span class="monospace">YYYY-MM-DD,10:00,13:00</span></p>
              <textarea v-model="availabilityText" class="form-control" rows="8"></textarea>
              <button class="btn btn-primary mt-3" @click="submitAvailability">Save Availability</button>
            </div>
          </div>
        </div>
        <div class="col-lg-7">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Current Availability</h2>
              <div class="table-responsive">
                <table class="table table-sm">
                  <thead><tr><th>Date</th><th>Start</th><th>End</th></tr></thead>
                  <tbody>
                    <tr v-for="slot in availability" :key="slot.id">
                      <td>{{ slot.available_date }}</td>
                      <td>{{ slot.start_time }}</td>
                      <td>{{ slot.end_time }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'appointments'" class="row g-4">
        <div class="col-lg-7">
          <div class="card dashboard-section">
            <div class="card-body">
              <h2 class="h5">Appointments</h2>
              <div class="table-responsive">
                <table class="table table-sm">
                  <thead><tr><th>Date</th><th>Time</th><th>Patient</th><th>Status</th><th></th></tr></thead>
                  <tbody>
                    <tr v-for="appointment in appointments" :key="appointment.id">
                      <td>{{ appointment.appointment_date }}</td>
                      <td>{{ appointment.appointment_time }}</td>
                      <td>{{ appointment.patient_name }}</td>
                      <td>{{ appointment.status }}</td>
                      <td class="text-end">
                        <button v-if="appointment.status === 'Booked'" class="btn btn-sm btn-outline-success me-2" @click="$emit('update-status', appointment.id, 'Completed')">Complete</button>
                        <button v-if="appointment.status === 'Booked'" class="btn btn-sm btn-outline-danger me-2" @click="$emit('update-status', appointment.id, 'Cancelled')">Cancel</button>
                        <button v-if="appointment.status === 'Completed'" class="btn btn-sm btn-outline-primary" @click="openTreatment(appointment)">Treatment</button>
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
              <h2 class="h5">Treatment Notes</h2>
              <form @submit.prevent="$emit('save-treatment', { ...treatmentForm })">
                <input v-model="treatmentForm.appointment_id" type="number" class="form-control mb-2" placeholder="Appointment ID" required>
                <input v-model="treatmentForm.diagnosis" class="form-control mb-2" placeholder="Diagnosis" required>
                <textarea v-model="treatmentForm.prescription" class="form-control mb-2" rows="2" placeholder="Prescription" required></textarea>
                <textarea v-model="treatmentForm.notes" class="form-control mb-2" rows="3" placeholder="Doctor notes" required></textarea>
                <input v-model="treatmentForm.follow_up_date" type="date" class="form-control mb-3">
                <button class="btn btn-primary w-100">Save Treatment</button>
              </form>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'history'" class="card dashboard-section">
        <div class="card-body">
          <h2 class="h5">Patient History</h2>
          <p class="text-secondary small">Use the buttons in dashboard to load a patient's history. This panel updates in the main app state.</p>
        </div>
      </div>
    </div>
  `,
};
