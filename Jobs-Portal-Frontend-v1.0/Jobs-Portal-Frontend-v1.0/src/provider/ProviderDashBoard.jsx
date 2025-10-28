import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const NAV_ITEMS = [
  { key: "postedJobs", label: "Posted Jobs" },
  { key: "postJob", label: "Post Job" },
  { key: "myProfile", label: "My Profile" },
];

// Decode JWT token
const decodeJWT = (token) => {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload));
  } catch {
    return {};
  }
};

// Format date
const formatDate = (dateString) => {
  if (!dateString) return "N/A";
  return new Date(dateString).toLocaleDateString();
};

const ProviderDashBoard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("postedJobs");
  const [data, setData] = useState([]);
  const [user, setUser] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitMessage, setSubmitMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [providerProfile, setProviderProfile] = useState(null);
  const [selectedJobApplicants, setSelectedJobApplicants] = useState(null);

  const [jobForm, setJobForm] = useState({
    title: "",
    description: "",
    location: "",
    pincode: "",
    salaryMin: "",
    salaryMax: "",
    salaryType: "",
    skillsRequired: "",
    experienceRequired: "",
    workType: "",
    jobCategory: "",
    openings: "",
    benefits: "",
    expiresAt: "",
  });

  // Decode JWT and extract providerId
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/signin");
      return;
    }

    const decoded = decodeJWT(token);
    const now = Math.floor(Date.now() / 1000);

    if (decoded.exp && decoded.exp < now) {
      localStorage.clear();
      navigate("/signin");
      return;
    }

    setUser({
      providerId: decoded.userId,
      phoneNumber: decoded.phoneNumber,
      role: decoded.role,
      token,
    });
  }, [navigate]);

  // Logout handler
  const handleLogout = () => {
    localStorage.clear();
    navigate("/signin");
  };

  // Generic fetch with JWT
  const fetchWithJWT = async (endpoint, setFn = setData) => {
    if (!user?.token) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
      });

      if (res.status === 401) {
        localStorage.clear();
        navigate("/signin");
        return;
      }

      if (!res.ok) throw new Error(`Network error: ${res.status}`);
      const json = await res.json();
      setFn(json);
    } catch (err) {
      console.error("Fetch error:", err);
      setError("Failed to fetch data");
      setFn([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch job applicants
  const fetchJobApplicants = async (jobId) => {
    if (!user?.token) return;
    setLoading(true);
    try {
      const res = await fetch(`http://localhost:8080/api/applications/applicationBasedOnJobid/${jobId}`, {
        headers: {
          Authorization: `Bearer ${user.token}`, 
        },
      });
      if (!res.ok) throw new Error("Failed to fetch applicants");
      const applicants = await res.json();
      setSelectedJobApplicants({ jobId, applicants });
    } catch (err) {
      console.error("Error fetching applicants:", err);
      setError("Failed to fetch applicants");
    } finally {
      setLoading(false);
    }
  };

  // Fetch data based on tab
  useEffect(() => {
    if (!user?.providerId || !user?.token) return;

    let endpoint = "";
    switch (activeTab) {
      case "postedJobs":
        endpoint = `http://localhost:8080/api/jobs/allJobsByProvider/${user.providerId}`;
        fetchWithJWT(endpoint);
        break;
      case "myProfile":
        endpoint = `http://localhost:8080/api/jobProviders/allProviders/${user.providerId}`;
        fetchWithJWT(endpoint, setProviderProfile);
        break;
      default:
        break;
    }
  }, [activeTab, user, navigate]);

  // Handle input change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setJobForm((prev) => ({ ...prev, [name]: value }));
  };

  // Handle Job Submit
  const handleJobSubmit = async (e) => {
    e.preventDefault();
    if (!user?.providerId || !user?.token) return;

    const endpoint = `http://localhost:8080/api/jobs/addJob/${user.providerId}`;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...jobForm,
          postedAt: new Date().toISOString(),
        }),
      });

      const responseText = await res.text();
      console.log("Response:", responseText);

      if (!res.ok)
        throw new Error(`Failed to post job: ${res.status} - ${responseText}`);

      setSubmitMessage("✅ Job posted successfully!");
      setJobForm({
        title: "",
        description: "",
        location: "",
        pincode: "",
        salaryMin: "",
        salaryMax: "",
        salaryType: "",
        skillsRequired: "",
        experienceRequired: "",
        workType: "",
        jobCategory: "",
        openings: "",
        benefits: "",
        expiresAt: "",
      });

      fetchWithJWT(
        `http://localhost:8080/api/jobs/allJobsByProvider/${user.providerId}`
      );
    } catch (err) {
      console.error("❌ Job Post Error:", err);
      setSubmitMessage("❌ Failed to post job. Check console for details.");
    }
  };

  // Accept Application
  const handleAccept = async (applicationId) => {
    if (!user?.token) return;
    try {
      const res = await fetch(
        `http://localhost:8080/api/applications/accept/${applicationId}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        }
      );
      if (!res.ok) throw new Error("Failed to accept application");
      
      // Refresh the applicants list after accepting
      if (selectedJobApplicants) {
        fetchJobApplicants(selectedJobApplicants.jobId);
      }
    } catch (err) {
      console.error(err);
      alert("Error updating status");
    }
  };

  // Filtered data for search
  const filteredData = searchTerm
    ? data.filter((item) =>
        JSON.stringify(item).toLowerCase().includes(searchTerm.toLowerCase())
      )
    : data;

  return (
    <div className="flex min-h-screen bg-gray-100">
      {/* Sidebar - Fixed */}
      <aside className="w-64 bg-black text-white flex flex-col py-8 px-6 sticky top-0 h-screen">
        <div className="mb-8 text-2xl font-extrabold tracking-wide text-center">
          Jobs Portal
        </div>

        <nav className="flex-1 mb-8">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              onClick={() => {
                setActiveTab(item.key);
                setSubmitMessage("");
                setSelectedJobApplicants(null);
              }}
              className={`w-full text-left px-4 py-3 rounded-lg mb-2 font-semibold transition-colors duration-150 ${
                activeTab === item.key
                  ? "bg-white text-black shadow border-l-4 border-black"
                  : "bg-black text-white hover:bg-gray-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="mt-auto w-full bg-white text-black px-4 py-3 rounded-lg font-bold shadow hover:bg-gray-200 transition"
        >
          Logout
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        <header className="flex items-center justify-between px-10 py-6 border-b border-gray-300 bg-white shadow-sm">
          <h1 className="text-3xl font-extrabold tracking-wide">Dashboard</h1>
          <div className="flex flex-col items-end">
            <span className="font-bold">
              {user.providerId || "N/A"}
            </span>
            <span className="text-xs text-gray-400">
              {user.role?.toUpperCase() || "PROVIDER"}
            </span>
          </div>
        </header>

        <main className="p-8 bg-gray-50 flex-1 overflow-y-auto">
          {loading && <p className="text-gray-500">Loading...</p>}
          {error && <p className="text-red-500">{error}</p>}

          {/* ✅ Posted Jobs */}
          {activeTab === "postedJobs" && (
            <div>
              <h2 className="text-2xl font-bold mb-6">Posted Jobs</h2>
              <input
                type="text"
                placeholder="Search jobs..."
                className="border border-gray-300 rounded px-4 py-2 w-full max-w-md mb-6 focus:ring-2 focus:ring-black focus:border-transparent"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              
              {selectedJobApplicants ? (
                <div>
                  <button
                    onClick={() => setSelectedJobApplicants(null)}
                    className="mb-4 px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 transition"
                  >
                    ← Back to Jobs
                  </button>
                  <h3 className="text-xl font-bold mb-4">Applicants for Job</h3>
                  {selectedJobApplicants.applicants.length > 0 ? (
                    <div className="grid gap-4">
                      {selectedJobApplicants.applicants.map((applicant, idx) => (
                        <div
                          key={idx}
                          className="p-6 bg-white shadow rounded-lg border border-gray-200 hover:shadow-lg transition"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <h4 className="font-bold text-lg text-gray-800">
                                {applicant.seeker?.name || "N/A"}
                              </h4>
                              <p className="text-gray-600">{applicant.seeker?.email || "N/A"}</p>
                              <p className="text-gray-500 text-sm">
                                Phone: {applicant.seeker?.phoneNumber || "N/A"}
                              </p>
                              <p className="text-sm mt-2">
                                <strong>Aadhaar:</strong> {applicant.seeker?.aadhaarNumber || "N/A"}
                              </p>
                            </div>
                            <div>
                              <p className="text-sm">
                                <strong>Applied At:</strong> {formatDate(applicant.appliedAt)}
                              </p>
                              <p className="text-sm">
                                <strong>Status:</strong>{" "}
                                <span className={`font-semibold ${
                                  applicant.status === "ACCEPTED" ? "text-green-600" :
                                  applicant.status === "REJECTED" ? "text-red-600" :
                                  "text-yellow-600"
                                }`}>
                                  {applicant.status || "PENDING"}
                                </span>
                              </p>
                              {applicant.seeker?.skills && (
                                <p className="text-sm">
                                  <strong>Skills:</strong> {applicant.seeker.skills}
                                </p>
                              )}
                              {applicant.seeker?.experience && (
                                <p className="text-sm">
                                  <strong>Experience:</strong> {applicant.seeker.experience} years
                                </p>
                              )}
                            </div>
                          </div>
                          
                          {/* Additional Seeker Details */}
                          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                            <div>
                              {applicant.seeker?.education && (
                                <p><strong>Education:</strong> {applicant.seeker.education}</p>
                              )}
                              {applicant.seeker?.address && (
                                <p><strong>Address:</strong> {applicant.seeker.address}</p>
                              )}
                            </div>
                            <div>
                              {applicant.seeker?.city && (
                                <p><strong>City:</strong> {applicant.seeker.city}</p>
                              )}
                              {applicant.seeker?.state && (
                                <p><strong>State:</strong> {applicant.seeker.state}</p>
                              )}
                            </div>
                          </div>

                          {applicant.status !== "ACCEPTED" && (
                            <button
                              onClick={() => handleAccept(applicant.applicationId)}
                              className="mt-4 px-6 py-2 bg-black text-white rounded hover:bg-gray-800 transition font-semibold"
                            >
                              Accept Application
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500">No applicants for this job yet.</p>
                  )}
                </div>
              ) : (
                <>
                  {filteredData.length > 0 ? (
                    <div className="grid gap-6">
                      {filteredData.map((job, idx) => (
                        <div
                          key={idx}
                          className="p-6 bg-white shadow rounded-lg border border-gray-200 hover:shadow-lg transition"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <h3 className="font-bold text-xl text-gray-800">{job.title}</h3>
                              <p className="text-gray-600">{job.companyName || job.provider?.name || "N/A"}</p>
                            </div>
                            <button
                              onClick={() => fetchJobApplicants(job.jobId)}
                              className="px-4 py-2 bg-gray-800 text-white rounded transition"
                            >
                              View Applicants
                            </button>
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                            <div>
                              <p className="text-sm"><strong>Location:</strong> {job.location}</p>
                              <p className="text-sm"><strong>Pincode:</strong> {job.pincode || "N/A"}</p>
                              <p className="text-sm"><strong>Work Type:</strong> {job.workType || "N/A"}</p>
                            </div>
                            <div>
                              <p className="text-sm"><strong>Salary:</strong> {job.salaryMin} - {job.salaryMax} {job.salaryType}</p>
                              <p className="text-sm"><strong>Experience:</strong> {job.experienceRequired} years</p>
                              <p className="text-sm"><strong>Openings:</strong> {job.openings || "N/A"}</p>
                            </div>
                            <div>
                              <p className="text-sm"><strong>Category:</strong> {job.jobCategory || "N/A"}</p>
                              <p className="text-sm"><strong>Posted:</strong> {formatDate(job.postedAt)}</p>
                              <p className="text-sm"><strong>Expires:</strong> {formatDate(job.expiresAt)}</p>
                            </div>
                          </div>

                          <div className="mb-4">
                            <p className="text-sm"><strong>Skills Required:</strong> {job.skillsRequired}</p>
                          </div>

                          {job.description && (
                            <div className="mb-4">
                              <p className="text-sm"><strong>Description:</strong></p>
                              <p className="text-gray-600 text-sm mt-1">{job.description}</p>
                            </div>
                          )}

                          {job.benefits && (
                            <div>
                              <p className="text-sm"><strong>Benefits:</strong></p>
                              <p className="text-gray-600 text-sm mt-1">{job.benefits}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500">No jobs posted yet.</p>
                  )}
                </>
              )}
            </div>
          )}

          {/* ✅ Post Job */}
          {activeTab === "postJob" && (
            <div>
              <h2 className="text-2xl font-bold mb-6">Post a Job</h2>
              {submitMessage && (
                <p className={`mb-4 text-lg ${submitMessage.includes("✅") ? "text-green-600" : "text-red-600"}`}>
                  {submitMessage}
                </p>
              )}
              <form
                onSubmit={handleJobSubmit}
                className="bg-white p-8 rounded-lg shadow space-y-6 max-w-4xl"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {Object.keys(jobForm).map((key) => (
                    <div key={key} className={key === "description" || key === "benefits" ? "md:col-span-2" : ""}>
                      <label className="font-semibold capitalize block mb-2 text-gray-700">
                        {key.replace(/([A-Z])/g, ' $1').trim()}
                      </label>
                      {key === "description" || key === "benefits" ? (
                        <textarea
                          name={key}
                          value={jobForm[key]}
                          onChange={handleInputChange}
                          className="w-full border border-gray-300 px-4 py-3 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                          rows={4}
                          required
                        />
                      ) : (
                        <input
                          type={key === "expiresAt" ? "date" : "text"}
                          name={key}
                          value={jobForm[key]}
                          onChange={handleInputChange}
                          className="w-full border border-gray-300 px-4 py-3 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                          required
                        />
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="submit"
                  className="bg-black text-white px-8 py-4 rounded-lg font-bold hover:bg-gray-800 transition text-lg"
                >
                  Post Job
                </button>
              </form>
            </div>
          )}

          {/* ✅ My Profile */}
          {activeTab === "myProfile" && (
            <div className="bg-white p-8 rounded-lg shadow max-w-4xl">
              <h2 className="text-2xl font-bold mb-6">My Profile</h2>
              {providerProfile ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {Object.entries(providerProfile).map(([key, value]) => (
                    <div key={key} className="border-b border-gray-200 pb-3">
                      <strong className="capitalize text-gray-700">
                        {key.replace(/([A-Z])/g, ' $1').trim()}:
                      </strong>
                      <p className="text-gray-600 mt-1">
                        {value ? (key.includes("At") || key.includes("Date") ? formatDate(value) : value.toString()) : "N/A"}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500">Loading profile...</p>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default ProviderDashBoard;