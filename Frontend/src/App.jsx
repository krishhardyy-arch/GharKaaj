import { Routes, Route, Navigate } from "react-router-dom";
import Index from "./Pages/Index.jsx";
import Login from "./Pages/Login.jsx";
import Register from "./Pages/Register.jsx";
import CustomerDashboard from "./Pages/CustomerDashboard.jsx";
import ProviderDashboard from "./Pages/ProviderDashboard.jsx";
import AdminDashboard from "./Pages/AdminDashboard.jsx";
import AdminCategories from "./Pages/AdminCategories.jsx";
import AdminServices from "./Pages/AdminServices.jsx";
import AdminProviders from "./Pages/AdminProviders.jsx";
import AdminUsers from "./Pages/AdminUsers.jsx";
import AdminRequests from "./Pages/AdminRequests.jsx";
import AdminBookings from "./Pages/AdminBookings.jsx";
import AdminPayments from "./Pages/AdminPayments.jsx";
import AdminReviews from "./Pages/AdminReviews.jsx";
import ProviderProfile from "./Pages/ProviderProfile.jsx";
import ProviderRequests from "./Pages/ProviderRequests.jsx";
import ProviderJobs from "./Pages/ProviderJobs.jsx";
import ProviderReviews from "./Pages/ProviderReviews.jsx";
import ProviderHistory from "./Pages/ProviderHistory.jsx";
import CustomerHistory from "./Pages/CustomerHistory.jsx";
import CustomerRequests from "./Pages/CustomerRequests.jsx";
import CustomerNewRequest from "./Pages/CustomerNewRequest.jsx";
import CustomerBookings from "./Pages/CustomerBookings.jsx";
import CustomerReceipt from "./Pages/CustomerReceipt.jsx";
import ProtectedRoute from "./Components/ProtectedRoute.jsx";

const App = () => {
    return (
        <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* dashboards can open only with the correct role */}
            <Route path="/customer-dashboard" element={
                <ProtectedRoute role="CUSTOMER"><CustomerDashboard /></ProtectedRoute>
            } />
            <Route path="/provider-dashboard" element={
                <ProtectedRoute role="PROVIDER"><ProviderDashboard /></ProtectedRoute>
            } />
            <Route path="/admin-dashboard" element={
                <ProtectedRoute role="ADMIN"><AdminDashboard /></ProtectedRoute>
            } />

            <Route path="/admin-categories" element={
                <ProtectedRoute role="ADMIN"><AdminCategories /></ProtectedRoute>
            } />
            <Route path="/admin-services" element={
                <ProtectedRoute role="ADMIN"><AdminServices /></ProtectedRoute>
            } />

            <Route path="/admin-providers" element={
                <ProtectedRoute role="ADMIN"><AdminProviders /></ProtectedRoute>
            } />
            <Route path="/admin-users" element={
                <ProtectedRoute role="ADMIN"><AdminUsers /></ProtectedRoute>
            } />
            <Route path="/admin-requests" element={
                <ProtectedRoute role="ADMIN"><AdminRequests /></ProtectedRoute>
            } />
            <Route path="/admin-bookings" element={
                <ProtectedRoute role="ADMIN"><AdminBookings /></ProtectedRoute>
            } />
            <Route path="/admin-payments" element={
                <ProtectedRoute role="ADMIN"><AdminPayments /></ProtectedRoute>
            } />
            <Route path="/admin-reviews" element={
                <ProtectedRoute role="ADMIN"><AdminReviews /></ProtectedRoute>
            } />
            <Route path="/provider-profile" element={
                <ProtectedRoute role="PROVIDER"><ProviderProfile /></ProtectedRoute>
            } />

            <Route path="/provider-requests" element={
                <ProtectedRoute role="PROVIDER"><ProviderRequests /></ProtectedRoute>
            } />
            <Route path="/provider-jobs" element={
                <ProtectedRoute role="PROVIDER"><ProviderJobs /></ProtectedRoute>
            } />
            <Route path="/provider-reviews" element={
                <ProtectedRoute role="PROVIDER"><ProviderReviews /></ProtectedRoute>
            } />
            <Route path="/provider-history" element={
                <ProtectedRoute role="PROVIDER"><ProviderHistory /></ProtectedRoute>
            } />
            <Route path="/customer-history" element={
                <ProtectedRoute role="CUSTOMER"><CustomerHistory /></ProtectedRoute>
            } />
            <Route path="/customer-requests" element={
                <ProtectedRoute role="CUSTOMER"><CustomerRequests /></ProtectedRoute>
            } />
            <Route path="/customer-bookings" element={
                <ProtectedRoute role="CUSTOMER"><CustomerBookings /></ProtectedRoute>
            } />
            <Route path="/customer-receipt/:id" element={
                <ProtectedRoute role="CUSTOMER"><CustomerReceipt /></ProtectedRoute>
            } />
            <Route path="/customer-new-request" element={
                <ProtectedRoute role="CUSTOMER"><CustomerNewRequest /></ProtectedRoute>
            } />

            <Route path="*" element={<Navigate to="/" />} />
        </Routes>
    );
};

export default App;
