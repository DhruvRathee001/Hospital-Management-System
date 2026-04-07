export const AuthView = {
  props: {
    busy: Boolean,
    errorMessage: String,
  },
  emits: ["login", "register"],
  data() {
    return {
      loginForm: {
        username: "admin",
        password: "admin123",
      },
      registerForm: {
        username: "",
        email: "",
        password: "",
        full_name: "",
        contact_number: "",
        age: "",
        gender: "Female",
        address: "",
        blood_group: "O+",
        emergency_contact: "",
      },
    };
  },
  template: `
    <div class="container py-5">
      <div class="row justify-content-center">
        <div class="col-12 col-xl-10">
          <div class="card hero-card">
            <div class="card-body p-4 p-lg-5">
              <div class="row g-4 align-items-start">
                <div class="col-lg-5">
                  <div class="mb-3">
                    <img src="/images/hospital_logo.png" alt="Hospital logo" class="site-logo-lg">
                  </div>
                  <span class="brand-pill mb-3">IITM MAD2 Project</span>
                  <h1 class="display-6 fw-bold mt-3">Hospital Management System</h1>
                  <p class="text-secondary">
                    Welcome to Elegant Care Hospital, where world-class medical expertise meets unwavering compassion.
                    Our state-of-the-art facility is dedicated to providing personalized, patient-centered care in a warm
                    and healing environment. From routine wellness to advanced treatments, our trusted team of specialists
                    is here to support you on every step of your health journey.
                  </p>

                  <div v-if="errorMessage" class="alert alert-danger">{{ errorMessage }}</div>
                </div>
                <div class="col-lg-7">
                  <div class="row g-4">
                    <div class="col-md-6">
                      <div class="border rounded-4 p-3 h-100">
                        <h2 class="h5 mb-3">Login</h2>
                        <form @submit.prevent="$emit('login', loginForm)">
                          <div class="mb-3">
                            <label class="form-label">Username</label>
                            <input v-model="loginForm.username" class="form-control" required>
                          </div>
                          <div class="mb-3">
                            <label class="form-label">Password</label>
                            <input v-model="loginForm.password" type="password" class="form-control" required>
                          </div>
                          <button class="btn btn-primary w-100" :disabled="busy">
                            {{ busy ? 'Please wait...' : 'Login' }}
                          </button>
                        </form>
                      </div>
                    </div>
                    <div class="col-md-6">
                      <div class="border rounded-4 p-3 h-100">
                        <h2 class="h5 mb-3">Patient Registration</h2>
                        <form @submit.prevent="$emit('register', registerForm)">
                          <div class="mb-2">
                            <input v-model="registerForm.full_name" class="form-control" placeholder="Full name" required>
                          </div>
                          <div class="mb-2">
                            <input v-model="registerForm.username" class="form-control" placeholder="Username" required>
                          </div>
                          <div class="mb-2">
                            <input v-model="registerForm.email" type="email" class="form-control" placeholder="Email" required>
                          </div>
                          <div class="mb-2">
                            <input v-model="registerForm.password" type="password" class="form-control" placeholder="Password" required>
                          </div>
                          <div class="mb-2">
                            <input v-model="registerForm.contact_number" class="form-control" placeholder="Contact number" required>
                          </div>
                          <div class="mb-2">
                            <input v-model="registerForm.address" class="form-control" placeholder="Address">
                          </div>
                          <button class="btn btn-outline-primary w-100 mt-2" :disabled="busy">
                            {{ busy ? 'Please wait...' : 'Register as Patient' }}
                          </button>
                        </form>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
};
