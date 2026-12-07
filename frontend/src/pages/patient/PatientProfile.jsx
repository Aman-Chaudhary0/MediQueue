import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  HeartPulse,
  LogOut,
  Phone,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import patientService from "../../api/patientService";
import authService from "../../api/authService";

const PatientProfile = () => {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { logout } = useAuth();
  const navigate = useNavigate();

  const fileInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [patientUserId, setPatientUserId] = useState("");
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [mobileNo, setMobileNo] = useState("");
  const [gender, setGender] = useState("male");
  const [profilePic, setProfilePic] = useState("https://via.placeholder.com/100");

  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState({ fullName: '', mobileNo: '', age: '', emergencyPhone: '' });
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // New profile fields
  const [medicalHistory, setMedicalHistory] = useState("");
  const [allergies, setAllergies] = useState("");
  const [currentMedications, setCurrentMedications] = useState("");
  const [emergencyContact, setEmergencyContact] = useState({
    name: "",
    relationship: "",
    phone: ""
  });
  const [insuranceDetails, setInsuranceDetails] = useState({
    provider: "",
    policyNumber: "",
    groupNumber: ""
  });
  const showLoading = authLoading || (isAuthenticated && loading);
  const displayError = !authLoading && !isAuthenticated
    ? "Please login again to load patient profile."
    : error;

  const openFilePicker = () => {
    if (fileInputRef.current) {
      // ensure picker opens even after same-file re-selection
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;

    const fetchMyPatient = async () => {
      try {
        setLoading(true);
        setError("");
        setSaveError("");
        setSaveSuccess("");

        const data = await patientService.getMyProfile();

        const patient = data?.patient;

        const uid = patient?._id || patient?.user?._id || "";
        setPatientUserId(uid);

        setFullName(patient?.user?.name || "");
        setAge(patient?.age || "");
        setMobileNo(patient?.mobileNo || "");
        setGender(patient?.gender || "male");

        // backend field name is profilepic
        setProfilePic(patient?.profilepic || "https://via.placeholder.com/100");

        // Set new profile fields
        setMedicalHistory(patient?.medicalHistory || "");
        setAllergies(patient?.allergies || "");
        setCurrentMedications(patient?.currentMedications || "");
        setEmergencyContact(patient?.emergencyContact || { name: "", relationship: "", phone: "" });
        setInsuranceDetails(patient?.insuranceDetails || { provider: "", policyNumber: "", groupNumber: "" });
      } catch (e) {
        setError(e?.message || "Failed to load patient profile");
      } finally {
        setLoading(false);
      }
    };

    fetchMyPatient();
  }, [isAuthenticated, authLoading]);

  useEffect(() => {
    return () => {
      if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl);
    };
  }, [uploadPreviewUrl]);

  const onChooseFile = (e) => {
    const file = e.target.files?.[0];
    setSaveError("");
    setSaveSuccess("");

    if (!file) {
      setSelectedFile(null);
      setUploadPreviewUrl("");
      return;
    }

    // optional guardrails
    const isImage = file.type.startsWith("image/");
    if (!isImage) {
      setSelectedFile(null);
      setUploadPreviewUrl("");
      setSaveError("Please select an image file (JPG/PNG).");
      return;
    }

    // 2MB limit (matches your UI text)
    const maxBytes = 2 * 1024 * 1024;
    if (file.size > maxBytes) {
      setSelectedFile(null);
      setUploadPreviewUrl("");
      setSaveError("Image should be up to 2MB.");
      return;
    }

    if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl);

    setSelectedFile(file);
    setUploadPreviewUrl(URL.createObjectURL(file));

    // allow picking the exact same file again later
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const validateProfileFields = () => {
    const errors = {
      fullName: !fullName?.trim() ? 'Full name is required' : fullName.trim().length < 2 ? 'Name must be at least 2 characters' : '',
      mobileNo: !mobileNo?.trim() ? 'Mobile number is required' : !/^\+?[0-9\s()-]{7,20}$/.test(mobileNo.trim()) || mobileNo.replace(/\D/g,'').length < 10 ? 'Enter a valid mobile number' : '',
      age: age !== '' && age != null ? (isNaN(age) || Number(age) < 0 || Number(age) > 150 ? 'Age must be between 0 and 150' : '') : '',
      emergencyPhone: emergencyContact.phone?.trim() ? (!/^\+?[0-9\s()-]{7,20}$/.test(emergencyContact.phone) || emergencyContact.phone.replace(/\D/g,'').length < 10 ? 'Enter a valid phone number' : '') : '',
    };
    setFieldErrors(errors);
    return errors;
  };

  const handleSave = async () => {
    const errors = validateProfileFields();
    if (Object.values(errors).some(Boolean)) return;

    try {
      setSaving(true);
      setSaveError("");
      setSaveSuccess("");

      if (!patientUserId) {
        throw new Error("Patient id not found. Please refresh and try again.");
      }

      // Create update object
      const patientData = {
        fullname: fullName,
        age: age,
        mobileNo: mobileNo,
        gender: gender,
        medicalHistory: medicalHistory,
        allergies: allergies,
        currentMedications: currentMedications,
        emergencyContact: emergencyContact,
        insuranceDetails: insuranceDetails,
      };

      // Call service with file if present
      const data = await patientService.updatePatient(patientUserId, patientData, selectedFile);

      setSaveSuccess("Profile updated successfully!");

      // refresh displayed values from backend (includes profilepic if uploaded)
      const updated = data?.patient;
      if (updated?.profilepic) {
        setProfilePic(updated.profilepic);
      }
      setSelectedFile(null);
      setUploadPreviewUrl("");
    } catch (e) {
      setSaveError(e?.message || "Failed to update profile");
      console.error("Error updating profile:", e);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await authService.logout();
      logout();
      setShowLogoutModal(false);
      navigate("/");
    } catch (err) {
      console.error("Logout failed:", err);
      alert("Logout failed. Please try again.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  // ==========================================================================================================================================================================

  if (showLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <div role="status" className="glass-card w-full max-w-sm rounded-3xl p-8 text-center">
          <div className="mx-auto mb-4 h-11 w-11 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600"></div>
          <p className="text-sm font-medium text-gray-600">Loading your profile...</p>
        </div>
      </div>
    );
  }

  if (displayError && !patientUserId) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="glass-card mx-auto w-full max-w-sm rounded-3xl p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertTriangle size={21} />
            </div>
            <h2 className="text-lg font-bold text-gray-900">Unable to load profile</h2>
          </div>
          <p className="mb-6 text-sm leading-6 text-gray-600">{displayError}</p>
          <button
            className="w-full rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-200 transition hover:-translate-y-0.5"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

// ==========================================================================================================================================================================

  return (
    <div className="min-h-screen px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-5xl">
      <header className="mb-6 sm:mb-8">
        <button
          type="button"
          onClick={() => navigate("/patient/dashboard")}
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/70 px-4 py-2 text-sm font-semibold text-indigo-700 shadow-sm transition hover:-translate-x-0.5 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          <ArrowLeft size={17} /> Back to dashboard
        </button>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-700">
              <UserRound size={14} /> Patient account
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">Your profile</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600 sm:text-base">Keep your contact and health information up to date for better care.</p>
          </div>
          <span className="inline-flex w-fit max-w-full flex-wrap items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-2 text-xs font-medium text-gray-600 sm:flex-nowrap">
            <ShieldCheck size={15} className="text-emerald-600" />
            Profile ID <span className="break-all font-semibold text-gray-900">{patientUserId || "-"}</span>
          </span>
        </div>

        {saveError ? (
          <div role="alert" className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <span>{saveError}</span>
          </div>
        ) : null}
        {saveSuccess ? (
          <div role="status" aria-live="polite" className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-800">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <span>{saveSuccess}</span>
          </div>
        ) : null}
      </header>

      <main className="glass-card overflow-hidden rounded-3xl">
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onChooseFile}
        />

        {/* Profile Photo */}
        <div className="flex flex-col gap-4 border-b border-indigo-100/70 bg-linear-to-r from-indigo-50/80 via-white/50 to-cyan-50/70 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-6">
          <button
            type="button"
            onClick={openFilePicker}
            className="group relative mx-auto shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 sm:mx-0"
            aria-label="Upload profile photo"
            title="Upload profile photo"
          >
            <img
              src={uploadPreviewUrl || profilePic || "https://via.placeholder.com/100"}
              alt="Patient profile"
              className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-md ring-1 ring-indigo-100 sm:h-28 sm:w-28"
            />
            <span className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-white shadow-md transition group-hover:scale-105">
              <Camera size={16} />
            </span>
          </button>

          <div className="min-w-0 text-center sm:text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Profile photo</p>
            <h2 className="mt-1 truncate text-xl font-bold text-gray-900">{fullName || "Patient"}</h2>
            <p className="mt-1 text-sm text-gray-500">A clear photo makes your profile easier to recognize.</p>
            <button
              type="button"
              onClick={openFilePicker}
              className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <Camera size={16} /> Change photo
            </button>
            <p className="mt-2 text-xs text-gray-500">JPG/PNG, up to 2 MB</p>
            {selectedFile ? (
              <p className="mt-2 truncate text-xs font-medium text-indigo-700">Selected: {selectedFile.name}</p>
            ) : null}
          </div>
        </div>

        {/* Form */}
        <div className="grid grid-cols-1 gap-5 p-4 sm:gap-6 sm:p-6 md:grid-cols-2 lg:p-8">
          <div className="md:col-span-2 flex items-center gap-3 border-b border-slate-100 pb-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <UserRound size={18} />
            </span>
            <div>
              <h2 className="font-bold text-gray-900">Personal information</h2>
              <p className="text-xs text-gray-500">Your basic contact details</p>
            </div>
          </div>

          {/* Name */}
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700">Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => { setFullName(e.target.value); setFieldErrors(p => ({...p, fullName:''})) }}
              className={`mt-1.5 w-full rounded-xl border bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition focus:outline-none focus:ring-4 focus:ring-indigo-100 ${fieldErrors.fullName ? 'border-rose-400 focus:border-rose-400' : 'border-slate-200 focus:border-indigo-400'}`}
            />
            {fieldErrors.fullName && <p className="mt-1 text-xs text-red-500">{fieldErrors.fullName}</p>}
          </div>

          {/* Age */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">Age</label>
            <input
              type="number"
              value={age}
              onChange={(e) => { setAge(e.target.value); setFieldErrors(p => ({...p, age:''})) }}
              className={`mt-1.5 w-full rounded-xl border bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition focus:outline-none focus:ring-4 focus:ring-indigo-100 ${fieldErrors.age ? 'border-rose-400 focus:border-rose-400' : 'border-slate-200 focus:border-indigo-400'}`}
            />
            {fieldErrors.age && <p className="mt-1 text-xs text-red-500">{fieldErrors.age}</p>}
          </div>

          {/* Mobile */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">Mobile number</label>
            <input
              type="tel"
              value={mobileNo}
              onChange={(e) => { setMobileNo(e.target.value); setFieldErrors(p => ({...p, mobileNo:''})) }}
              className={`mt-1.5 w-full rounded-xl border bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition focus:outline-none focus:ring-4 focus:ring-indigo-100 ${fieldErrors.mobileNo ? 'border-rose-400 focus:border-rose-400' : 'border-slate-200 focus:border-indigo-400'}`}
            />
            {fieldErrors.mobileNo && <p className="mt-1 text-xs text-red-500">{fieldErrors.mobileNo}</p>}
          </div>

          {/* Gender */}
          <div className="md:col-span-2">
            <label className="mb-2 block text-sm font-semibold text-slate-700">Gender</label>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setGender("male")}
                className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  gender === "male" ? "border-indigo-600 bg-indigo-600 text-white shadow-sm" : "border-slate-200 bg-white text-gray-600 hover:border-indigo-200 hover:bg-indigo-50"
                }`}
              >
                Male
              </button>

              <button
                type="button"
                onClick={() => setGender("female")}
                className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  gender === "female" ? "border-indigo-600 bg-indigo-600 text-white shadow-sm" : "border-slate-200 bg-white text-gray-600 hover:border-indigo-200 hover:bg-indigo-50"
                }`}
              >
                Female
              </button>

              <button
                type="button"
                onClick={() => setGender("other")}
                className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  gender === "other" ? "border-indigo-600 bg-indigo-600 text-white shadow-sm" : "border-slate-200 bg-white text-gray-600 hover:border-indigo-200 hover:bg-indigo-50"
                }`}
              >
                Other
              </button>
            </div>
          </div>

          <div className="md:col-span-2 flex items-center gap-3 border-b border-slate-100 pb-3 pt-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <HeartPulse size={18} />
            </span>
            <div>
              <h2 className="font-bold text-gray-900">Health information</h2>
              <p className="text-xs text-gray-500">Share details that may help your care team</p>
            </div>
          </div>

          {/* Medical History */}
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700">Medical history</label>
            <textarea
              value={medicalHistory}
              onChange={(e) => setMedicalHistory(e.target.value.slice(0, 2000))}
              placeholder="e.g., Diabetes, Hypertension, Previous surgeries"
              className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              rows={3}
              maxLength="2000"
            />
            <div className="mt-1 text-right text-xs text-gray-400">{medicalHistory.length}/2000 characters</div>
          </div>

          {/* Allergies */}
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700">Allergies</label>
            <textarea
              value={allergies}
              onChange={(e) => setAllergies(e.target.value.slice(0, 500))}
              placeholder="e.g., Penicillin, Peanuts, Shellfish"
              className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              rows={2}
              maxLength="500"
            />
            <div className="mt-1 text-right text-xs text-gray-400">{allergies.length}/500 characters</div>
          </div>

          {/* Current Medications */}
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700">Current medications</label>
            <textarea
              value={currentMedications}
              onChange={(e) => setCurrentMedications(e.target.value.slice(0, 500))}
              placeholder="e.g., Metformin 500mg daily, Atorvastatin 20mg"
              className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              rows={3}
              maxLength="500"
            />
            <div className="mt-1 text-right text-xs text-gray-400">{currentMedications.length}/500 characters</div>
          </div>

          {/* Emergency Contact Section */}
          <div className="md:col-span-2 flex items-center gap-3 border-b border-slate-100 pb-3 pt-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Phone size={17} />
            </span>
            <div>
              <h2 className="font-bold text-gray-900">Emergency contact</h2>
              <p className="text-xs text-gray-500">Someone we can reach if needed</p>
            </div>
          </div>

          {/* Emergency Contact Name */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">Contact name</label>
            <input
              type="text"
              value={emergencyContact.name}
              onChange={(e) => setEmergencyContact({ ...emergencyContact, name: e.target.value })}
              placeholder="Full name"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100"
            />
          </div>

          {/* Emergency Contact Relationship */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">Relationship</label>
            <input
              type="text"
              value={emergencyContact.relationship}
              onChange={(e) => setEmergencyContact({ ...emergencyContact, relationship: e.target.value })}
              placeholder="e.g., Spouse, Parent, Sibling"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100"
            />
          </div>

          {/* Emergency Contact Phone */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">Phone number</label>
            <input
              type="tel"
              value={emergencyContact.phone}
              onChange={(e) => { setEmergencyContact({ ...emergencyContact, phone: e.target.value }); setFieldErrors(p => ({...p, emergencyPhone:''})) }}
              placeholder="Phone number"
              className={`mt-1.5 w-full rounded-xl border bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition focus:outline-none focus:ring-4 focus:ring-indigo-100 ${fieldErrors.emergencyPhone ? 'border-rose-400 focus:border-rose-400' : 'border-slate-200 focus:border-indigo-400'}`}
            />
            {fieldErrors.emergencyPhone && <p className="mt-1 text-xs text-red-500">{fieldErrors.emergencyPhone}</p>}
          </div>

          {/* Insurance Details Section */}
          <div className="md:col-span-2 flex items-center gap-3 border-b border-slate-100 pb-3 pt-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
              <CreditCard size={18} />
            </span>
            <div>
              <h2 className="font-bold text-gray-900">Insurance details</h2>
              <p className="text-xs text-gray-500">Optional information about your coverage</p>
            </div>
          </div>

          {/* Insurance Provider */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">Insurance provider</label>
            <input
              type="text"
              value={insuranceDetails.provider}
              onChange={(e) => setInsuranceDetails({ ...insuranceDetails, provider: e.target.value })}
              placeholder="e.g., Blue Cross, Aetna"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100"
            />
          </div>

          {/* Policy Number */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">Policy number</label>
            <input
              type="text"
              value={insuranceDetails.policyNumber}
              onChange={(e) => setInsuranceDetails({ ...insuranceDetails, policyNumber: e.target.value })}
              placeholder="Policy number"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100"
            />
          </div>

          {/* Group Number */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">Group number</label>
            <input
              type="text"
              value={insuranceDetails.groupNumber}
              onChange={(e) => setInsuranceDetails({ ...insuranceDetails, groupNumber: e.target.value })}
              placeholder="Group number"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100"
            />
          </div>
        </div>

        {/* Preview Section */}
        <div className="mx-4 mb-4 mt-1 border-t border-slate-100 pt-6 sm:mx-6 sm:mb-6 lg:mx-8">
          <button
            type="button"
            onClick={() => setShowPreview(!showPreview)}
            aria-expanded={showPreview}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            {showPreview ? <EyeOff size={18} /> : <Eye size={18} />}
            <span>{showPreview ? "Hide" : "Show"} Profile Preview</span>
          </button>

          {showPreview && (
            <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 sm:p-5">
              <h3 className="mb-4 font-bold text-gray-900">Profile preview</h3>
              <div className="rounded-xl border border-slate-100 bg-white p-4 sm:p-5">
                {/* Profile Picture Preview */}
                <div className="mb-5 flex items-center gap-4 border-b border-slate-100 pb-4">
                  <img
                    src={uploadPreviewUrl || profilePic}
                    alt="Preview"
                    className="h-16 w-16 rounded-full border-2 border-white object-cover shadow-sm ring-1 ring-slate-200"
                  />
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Name</p>
                    <p className="mt-1 font-semibold text-gray-900">{fullName || "-"}</p>
                  </div>
                </div>

                {/* Basic Info Grid */}
                <div className="mb-5 grid grid-cols-2 gap-3 border-b border-slate-100 pb-5 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs font-medium text-gray-500">Age</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">{age || "-"}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs font-medium text-gray-500">Gender</p>
                    <p className="mt-1 text-sm font-semibold capitalize text-gray-900">{gender || "-"}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs font-medium text-gray-500">Mobile</p>
                    <p className="mt-1 break-words text-sm font-semibold text-gray-900">{mobileNo || "-"}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs font-medium text-gray-500">Emergency contact</p>
                    <p className="mt-1 break-words text-sm font-semibold text-gray-900">{emergencyContact.name || "-"}</p>
                  </div>
                </div>

                {/* Medical Info Summary */}
                <div className="space-y-4">
                  {medicalHistory && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">Medical history</p>
                      <p className="whitespace-pre-wrap rounded-xl bg-indigo-50 p-3 text-sm leading-6 text-gray-700">{medicalHistory}</p>
                    </div>
                  )}
                  {allergies && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">Allergies</p>
                      <p className="whitespace-pre-wrap rounded-xl bg-rose-50 p-3 text-sm leading-6 text-rose-800">{allergies}</p>
                    </div>
                  )}
                  {currentMedications && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">Current medications</p>
                      <p className="whitespace-pre-wrap rounded-xl bg-emerald-50 p-3 text-sm leading-6 text-gray-700">{currentMedications}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="mx-4 mb-4 mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:mx-6 sm:mb-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end lg:mx-8">
          <button
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 transition hover:border-indigo-200 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            type="button"
            onClick={() => navigate("/change-password")}
          >
            Change Password
          </button>

          <button
            className={`inline-flex items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
              saving ? "cursor-not-allowed opacity-70" : ""
            }`}
            type="button"
            onClick={handleSave}
            disabled={saving}
          >
            <Save size={17} />
            {saving ? "Saving..." : "Save changes"}
          </button>


          <button
            className={`flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 ${
              isLoggingOut ? "cursor-not-allowed opacity-70" : ""
            }`}
            type="button"
            onClick={() => setShowLogoutModal(true)}
            disabled={isLoggingOut}
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </main>
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-labelledby="logout-dialog-title" className="w-full max-w-sm rounded-3xl border border-white/60 bg-white p-6 shadow-2xl sm:p-7">
            <div className="flex items-center gap-3 mb-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertTriangle size={21} />
              </span>
              <h2 id="logout-dialog-title" className="text-lg font-bold text-gray-900">Log out?</h2>
            </div>
            <p className="mb-6 text-sm leading-6 text-gray-600">Are you sure you want to log out? You'll need to sign in again to access your account.</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowLogoutModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                disabled={isLoggingOut}
              >
                Cancel
              </button>
              <button
                onClick={handleLogout}
                className={`flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 ${
                  isLoggingOut ? "cursor-not-allowed opacity-70" : ""
                }`}
                disabled={isLoggingOut}
              >
                <LogOut size={16} />
                {isLoggingOut ? "Logging out..." : "Logout"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientProfile;
