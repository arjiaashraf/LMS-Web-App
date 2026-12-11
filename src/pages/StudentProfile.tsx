import {
  User,
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  GraduationCap,
  Globe,
  Hash,
  Edit,
  Upload,
  Save,
  X
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { apiFetch as fetch } from "../services/api";

function StudentProfile() {
  const navigate = useNavigate();
  const [studentId, setStudentId] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const [profile, setProfile] = useState({
    name: "",
    email: "",
    family_name: "",
    age: "",
    grade: "",
    course_class: "",
    whatsapp: "",
    country: "",
    state: "",
    source: "",
    profile_photo: ""
  });

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (!userStr) {
      navigate("/login");
      return;
    }
    try {
      const userData = JSON.parse(userStr);
      if (userData.id) {
        setStudentId(userData.id);
        fetchStudentProfile(userData.id);
      }
    } catch (e) {
      console.error("Session error", e);
    }
  }, [navigate]);

  const fetchStudentProfile = async (id: number) => {
    try {
      const response = await fetch(`/api/student/${id}`);
      const data = await response.json();
      if (response.ok) {
        setProfile({
          name: data.name || "",
          email: data.email || "",
          family_name: data.family_name || "",
          age: data.age || "",
          grade: data.grade || "",
          course_class: data.course_class || "",
          whatsapp: data.whatsapp || data.phone || "",
          country: data.country || "",
          state: data.state || "",
          source: data.source || "",
          profile_photo: data.profile_photo || ""
        });
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfile({ ...profile, profile_photo: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) return;

    try {
      const response = await fetch(`/api/student/update-profile/${studentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message);
        setIsEditing(false);
        fetchStudentProfile(studentId);
      } else {
        alert(data.message || "Failed to update profile.");
      }
    } catch (error) {
      console.error("Error updating profile:", error);
      alert("Server error.");
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .substring(0, 2);
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-white border-b h-20 flex items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <Link to="/student-dashboard" className="p-2 rounded-lg hover:bg-slate-100">
            <ArrowLeft size={22} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">My Profile</h1>
            <p className="text-sm text-slate-500">Manage your personal and course enrollment details</p>
          </div>
        </div>

        <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold overflow-hidden">
          {profile.profile_photo ? (
            <img src={profile.profile_photo} alt="Avatar" className="w-full h-full object-cover" />
          ) : (
            getInitials(profile.name || "Student")
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6">
        {/* PROFILE HEADER */}
        <div className="bg-blue-600 rounded-xl p-7 text-white mb-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            <div className="w-24 h-24 rounded-full bg-white text-blue-600 flex items-center justify-center text-3xl font-bold overflow-hidden border-2 border-white">
              {profile.profile_photo ? (
                <img src={profile.profile_photo} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                getInitials(profile.name || "Student")
              )}
            </div>
            <div className="text-center sm:text-left">
              <h2 className="text-2xl font-bold">{profile.name || "Student Name"}</h2>
              <p className="text-blue-100 mt-1">{profile.course_class || "Course / Class Not Set"}</p>
              <span className="inline-block bg-blue-700/70 text-blue-100 text-xs font-semibold px-3 py-1 rounded-full mt-2">
                Student Unique ID: STU-00{studentId}
              </span>
            </div>
          </div>
        </div>

        {/* EDIT FORM OR VIEW MODE */}
        {isEditing ? (
          <form onSubmit={handleUpdate} className="bg-white rounded-xl shadow-sm p-6 mb-6 space-y-6">
            <div className="flex items-center justify-between border-b pb-4">
              <h2 className="text-lg font-bold text-slate-800">Edit Profile & Course Details</h2>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex flex-col items-center mb-4">
              <label className="cursor-pointer bg-blue-50 text-blue-700 px-4 py-2 rounded-lg border border-blue-200 text-sm font-medium hover:bg-blue-100 transition flex items-center gap-2">
                <Upload size={16} /> Upload New Photo
                <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
              </label>
            </div>

            {/* PERSONAL SECTION IN EDIT */}
            <div>
              <h3 className="text-md font-semibold text-slate-700 mb-3">Personal Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Student Name</label>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="Enter student name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Family / Parent Name</label>
                  <input
                    type="text"
                    value={profile.family_name}
                    onChange={(e) => setProfile({ ...profile, family_name: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="Enter family or parent name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Age</label>
                  <input
                    type="text"
                    value={profile.age}
                    onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. 10"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">WhatsApp Number</label>
                  <input
                    type="text"
                    value={profile.whatsapp}
                    onChange={(e) => setProfile({ ...profile, whatsapp: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. +1 571 548 2311"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Country</label>
                  <input
                    type="text"
                    value={profile.country}
                    onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. USA"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">State / Province</label>
                  <input
                    type="text"
                    value={profile.state}
                    onChange={(e) => setProfile({ ...profile, state: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. Virginia"
                  />
                </div>
              </div>
            </div>

            {/* COURSE & ENROLLMENT SECTION IN EDIT */}
            <div className="pt-4 border-t">
              <h3 className="text-md font-semibold text-slate-700 mb-3">Course & Academic Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Enrolled Course / Class</label>
                  <input
                    type="text"
                    value={profile.course_class}
                    onChange={(e) => setProfile({ ...profile, course_class: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. Quran e Pak, Islamic Study"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Grade</label>
                  <input
                    type="text"
                    value={profile.grade}
                    onChange={(e) => setProfile({ ...profile, grade: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. Grade 1 / Level 2"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">How did you find us? (Source)</label>
                  <input
                    type="text"
                    value={profile.source}
                    onChange={(e) => setProfile({ ...profile, source: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. Facebook, Website, Referral"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2"
              >
                <Save size={16} /> Save Changes
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* PERSONAL INFORMATION */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="bg-blue-100 text-blue-600 p-3 rounded-lg">
                    <User size={22} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">Personal Information</h2>
                    <p className="text-sm text-slate-500">Your personal & contact details</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-2 border border-slate-300 px-4 py-2 rounded-lg hover:bg-slate-50 text-slate-700 font-medium"
                >
                  <Edit size={16} /> Edit Profile
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex items-center gap-3">
                  <Mail className="text-blue-600" size={20} />
                  <div>
                    <p className="text-xs text-slate-400">Email</p>
                    <p className="font-medium text-slate-700">{profile.email || "Not Provided"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <User className="text-indigo-600" size={20} />
                  <div>
                    <p className="text-xs text-slate-400">Family / Parent Name</p>
                    <p className="font-medium text-slate-700">{profile.family_name || "Not Provided"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Phone className="text-green-600" size={20} />
                  <div>
                    <p className="text-xs text-slate-400">WhatsApp</p>
                    <p className="font-medium text-slate-700">{profile.whatsapp || "Not Provided"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Hash className="text-amber-600" size={20} />
                  <div>
                    <p className="text-xs text-slate-400">Age</p>
                    <p className="font-medium text-slate-700">{profile.age || "Not Provided"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Globe className="text-cyan-600" size={20} />
                  <div>
                    <p className="text-xs text-slate-400">Country</p>
                    <p className="font-medium text-slate-700">{profile.country || "Not Provided"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <MapPin className="text-red-600" size={20} />
                  <div>
                    <p className="text-xs text-slate-400">State</p>
                    <p className="font-medium text-slate-700">{profile.state || "Not Provided"}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* COURSE & ACADEMIC INFORMATION */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="bg-purple-100 text-purple-600 p-3 rounded-lg">
                  <GraduationCap size={22} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Course & Academic Information</h2>
                  <p className="text-sm text-slate-500">Your enrolled course and grade details</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-slate-50 rounded-lg p-4">
                  <p className="text-xs text-slate-400">Course / Class</p>
                  <p className="font-semibold text-slate-700 mt-1">{profile.course_class || "Not Provided"}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <p className="text-xs text-slate-400">Grade</p>
                  <p className="font-semibold text-green-600 mt-1">{profile.grade || "Not Provided"}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <p className="text-xs text-slate-400">Source</p>
                  <p className="font-semibold text-slate-700 mt-1">{profile.source || "Not Provided"}</p>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default StudentProfile;