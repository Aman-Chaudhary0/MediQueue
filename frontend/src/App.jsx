import React from 'react'
import { Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'

const Home = React.lazy(() => import('./pages/public/Home'))
const Login = React.lazy(() => import('./pages/auth/Login'))
const Register = React.lazy(() => import('./pages/auth/Register'))
const ForgotPassword = React.lazy(() => import('./pages/auth/ForgotPassword'))
const ResetPassword = React.lazy(() => import('./pages/auth/ResetPassword'))
const ForgotPasswordOtp = React.lazy(() => import('./pages/auth/ForgotPasswordOtp'))
const ChangePassword = React.lazy(() => import('./pages/auth/ChangePassword'))
const DoctorEmailVerification = React.lazy(() => import('./pages/auth/DoctorEmailVerification'))
const BookAppointment = React.lazy(() => import('./pages/patient/BookAppointment'))
const Dashboard = React.lazy(() => import('./pages/patient/Dashboard'))
const LiveQueue = React.lazy(() => import('./pages/patient/LiveQueue'))
const AppointmentHistory = React.lazy(() => import('./pages/patient/AppointmentHistory'))
const DoctorDashboard = React.lazy(() => import('./pages/doctor/DoctorDashboard'))
const QueueManagement = React.lazy(() => import('./pages/doctor/QueueManagement'))
const AdminDashboard = React.lazy(() => import('./pages/admin/AdminDashboard'))
const ManageDoctors = React.lazy(() => import('./pages/admin/ManageDoctors'))
const ContactUs = React.lazy(() => import('./pages/public/ContactUs'))
const DoctorProfile = React.lazy(() => import('./pages/doctor/DoctorProfile'))
const PatientProfile = React.lazy(() => import('./pages/patient/PatientProfile'))
const AppointmentDetails = React.lazy(() => import('./pages/patient/AppointmentDetails'))
const Analytics = React.lazy(() => import('./pages/admin/Analytics'))
const NotFound = React.lazy(() => import('./pages/public/NotFound'))

const App = () => {

// ==========================================================================================================================================================================

  return (
    <div>
      <React.Suspense fallback={<div role="status">Loading page...</div>}>
      <Routes>

        {/* Public Routes  */}
        <Route path="/" element={<Home />} />
        <Route path='/contact-us' element={<ContactUs />} />



        {/* Auth Routes */}
        <Route path='/login' element={<Login />} />
        <Route path='/register' element={<Register />} />
        <Route path='/forgot-password' element={<ForgotPassword />} />
        <Route path='/forgot-password-otp' element={<ForgotPasswordOtp />} />
        <Route path='/reset-password' element={<ResetPassword />} />

        <Route path='/doctor-email-verification' element={<DoctorEmailVerification />} />
        <Route path='/change-password' element={<ProtectedRoute requiredRoles={['patient', 'doctor', 'admin']}><ChangePassword /></ProtectedRoute>} />



        {/* patient Routes */}
        <Route path='/patient/dashboard' element={<ProtectedRoute requiredRoles={['patient']}><Dashboard /></ProtectedRoute>} />
        <Route path='/patient/book-appointment' element={<ProtectedRoute requiredRoles={['patient']}><BookAppointment /></ProtectedRoute>} />
        <Route path='/patient/appointment-history' element={<ProtectedRoute requiredRoles={['patient']}><AppointmentHistory /></ProtectedRoute>} />
        <Route path='/patient/live-queue' element={<ProtectedRoute requiredRoles={['patient']}><LiveQueue /></ProtectedRoute>} />
        <Route path='/patient/appointment/:appointmentId' element={<ProtectedRoute requiredRoles={['patient']}><AppointmentDetails /></ProtectedRoute>} />
        <Route path='/patient/profile' element={<ProtectedRoute requiredRoles={['patient']}><PatientProfile /></ProtectedRoute>} />



        {/* Doctor Routes */}
        <Route path='/doctor/dashboard' element={<ProtectedRoute requiredRoles={['doctor']}><DoctorDashboard /></ProtectedRoute>} />
        <Route path='/doctor/queue-management' element={<ProtectedRoute requiredRoles={['doctor']}><QueueManagement /></ProtectedRoute>} />
        <Route path='/doctor/profile' element={<ProtectedRoute requiredRoles={['doctor']}><DoctorProfile /></ProtectedRoute>} />


        {/* admin rouutes */}
        <Route path='/admin/dashboard' element={<ProtectedRoute requiredRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
        <Route path='/admin/manage-doctors' element={<ProtectedRoute requiredRoles={['admin']}><ManageDoctors /></ProtectedRoute>} />
        <Route path='/admin/analytics' element={<ProtectedRoute requiredRoles={['admin']}><Analytics /></ProtectedRoute>} />
        {/* AdminProfile route removed (admin profile page deleted) */}

        {/* 404 Not Found - Catch all invalid routes */}
        <Route path='*' element={<NotFound />} />

      </Routes>
      </React.Suspense>

    </div>
  )
}

export default App
