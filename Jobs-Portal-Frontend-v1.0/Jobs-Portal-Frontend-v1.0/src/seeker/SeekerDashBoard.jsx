import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const sections = [
  { key: "allJobs", label: "All Jobs" },
  { key: "appliedJobs", label: "Applied Jobs" },
  { key: "profile", label: "My Profile" },
];

// JWT Decode Helper
const decodeJWT = (token) => {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload));
  } catch {
    return {};
  }
};

// Format date/time according to system locale
const formatDateTime = (datetime) => {
  if (!datetime) return "N/A";
  const date = new Date(datetime);
  return date.toLocaleString();
};

const SeekerDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState({});
  const [seekerId, setSeekerId] = useState(null);
  const [activeSection, setActiveSection] = useState("allJobs");
  const [allJobs, setAllJobs] = useState([]);
  const [appliedJobs, setAppliedJobs] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [withdrawConfirm, setWithdrawConfirm] = useState({}); // { [applicationId]: true/false }

  // Search and Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState({
    location: "",
    experienceRequired: "",
    jobCategory: "",
    workType: "",
    salaryMin: "",
    postedAfter: ""
  });
  const [showFilters, setShowFilters] = useState(false);
  const [filteredJobs, setFilteredJobs] = useState([]);

  // Job Details Modal state
  const [selectedJob, setSelectedJob] = useState(null);
  const [jobDetails, setJobDetails] = useState(null);
  const [loadingJobDetails, setLoadingJobDetails] = useState(false);

  const baseUrl = "http://localhost:8080/api";
  const token = localStorage.getItem("token");

  // Authenticated fetch helper
  const authFetch = async (url, options = {}) => {
    if (!token) return navigate("/signin");
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    };
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
      localStorage.clear();
      navigate("/signin");
      return null;
    }
    return res;
  };

  const authFetchJSON = async (url, options = {}) => {
    const res = await authFetch(url, options);
    if (!res) return null;
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json();
  };

  // Decode JWT and set user
  useEffect(() => {
    if (!token) return navigate("/signin");
    const decoded = decodeJWT(token);
    if (!decoded || !decoded.userId) {
      localStorage.clear();
      navigate("/signin");
      return;
    }
    const now = Math.floor(Date.now() / 1000);
    if (decoded.exp && decoded.exp < now) {
      localStorage.clear();
      navigate("/signin");
      return;
    }
    setUser({ userId: decoded.userId, phoneNumber: decoded.phoneNumber, role: decoded.role });
    setSeekerId(decoded.userId);
  }, [navigate, token]);

  // Logout
  const handleLogout = () => {
    localStorage.clear();
    navigate("/signin");
  };

  // Fetch all jobs and applied jobs
  useEffect(() => {
    if (!seekerId) return;

    const fetchJobs = async () => {
      setLoading(true);
      try {
        const [jobsData, appliedData] = await Promise.all([
          authFetchJSON(`${baseUrl}/jobs/allJobs`),
          authFetchJSON(`${baseUrl}/applications/myApplications/${seekerId}`),
        ]);
        setAllJobs(Array.isArray(jobsData) ? jobsData : []);
        setFilteredJobs(Array.isArray(jobsData) ? jobsData : []);
        setAppliedJobs(Array.isArray(appliedData) ? appliedData : []);
      } catch (err) {
        console.error(err);
        setAllJobs([]);
        setFilteredJobs([]);
        setAppliedJobs([]);
      } finally {
        setLoading(false);
      }
    };

    fetchJobs();
  }, [seekerId]);

  // Fetch seeker profile
  useEffect(() => {
    if (!seekerId) return;
    const fetchProfile = async () => {
      try {
        const data = await authFetchJSON(`${baseUrl}/jobSeekers/allJobSeekers/${seekerId}`);
        setProfile(data);
        // Update user state with profile name
        if (data && data.name) {
          setUser(prev => ({ ...prev, name: data.name }));
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchProfile();
  }, [seekerId]);

  // Fetch job details
  const fetchJobDetails = async (jobId) => {
    setLoadingJobDetails(true);
    try {
      const data = await authFetchJSON(`${baseUrl}/jobs/allJobs/${jobId}`);
      setJobDetails(data);
    } catch (err) {
      console.error("Error fetching job details:", err);
      setJobDetails(null);
    } finally {
      setLoadingJobDetails(false);
    }
  };

  // Handle More Info click
  const handleMoreInfo = async (job) => {
    setSelectedJob(job);
    await fetchJobDetails(job.jobId);
  };

  // Close job details modal
  const closeJobDetails = () => {
    setSelectedJob(null);
    setJobDetails(null);
  };

  // Search jobs
  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setFilteredJobs(allJobs);
      return;
    }

    setLoading(true);
    try {
      const data = await authFetchJSON(`${baseUrl}/jobs/search?query=${encodeURIComponent(searchQuery)}`);
      setFilteredJobs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Search error:", err);
      setFilteredJobs([]);
    } finally {
      setLoading(false);
    }
  };

  // Filter jobs
  const handleFilter = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      
      Object.entries(filters).forEach(([key, value]) => {
        if (value && value !== "") {
          params.append(key, value);
        }
      });

      const queryString = params.toString();
      const url = `${baseUrl}/jobs/filter${queryString ? `?${queryString}` : ''}`;
      
      const data = await authFetchJSON(url);
      setFilteredJobs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Filter error:", err);
      setFilteredJobs([]);
    } finally {
      setLoading(false);
    }
  };

  // Reset filters
  const handleResetFilters = () => {
    setFilters({
      location: "",
      experienceRequired: "",
      jobCategory: "",
      workType: "",
      salaryMin: "",
      postedAfter: ""
    });
    setFilteredJobs(allJobs);
  };

  // Apply for a job
  const handleApply = async (jobId) => {
    if (!seekerId) return;
    setLoading(true);
    try {
      const payload = { job: { jobId }, seeker: { seekerId }, status: "Pending" };
      const appliedJob = await authFetchJSON(`${baseUrl}/applications/apply`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setAppliedJobs((prev) => [...prev, appliedJob]);
    } catch (err) {
      console.error("Apply error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Withdraw application
  const handleWithdraw = async (applicationId) => {
    setLoading(true);
    try {
      await authFetch(`${baseUrl}/applications/${applicationId}`, { method: "DELETE" });
      setAppliedJobs((prev) => prev.filter((app) => app.applicationId !== applicationId));
      setWithdrawConfirm({ ...withdrawConfirm, [applicationId]: false });
    } catch (err) {
      console.error("Withdraw error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Job Details Modal Component
  const JobDetailsModal = () => {
    if (!selectedJob) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
          <div className="p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-3xl font-bold text-gray-800">{selectedJob.title}</h2>
                <p className="text-xl text-gray-600 mt-2">{jobDetails?.provider?.name}</p>
              </div>
              <button
                onClick={closeJobDetails}
                className="text-gray-500 hover:text-gray-700 text-2xl bg-gray-100 hover:bg-gray-200 rounded-full w-10 h-10 flex items-center justify-center"
              >
                &times;
              </button>
            </div>

            {loadingJobDetails ? (
              <div className="text-center py-8">Loading job details...</div>
            ) : jobDetails ? (
              <div className="space-y-6">
                {/* Company Information */}
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                  <h3 className="text-lg font-semibold text-blue-800 mb-3">Company Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="mb-2"><strong className="text-gray-700">Company Name:</strong> {jobDetails.provider?.name}</p>
                      <p className="mb-2"><strong className="text-gray-700">Email:</strong> {jobDetails.provider?.email}</p>
                      <p><strong className="text-gray-700">Phone:</strong> {jobDetails.provider?.phoneNumber || "Not provided"}</p>
                    </div>
                    <div>
                      <p className="mb-2"><strong className="text-gray-700">Location:</strong> {jobDetails.location}</p>
                      <p><strong className="text-gray-700">Work Type:</strong> {jobDetails.workType || "Not specified"}</p>
                    </div>
                  </div>
                </div>

                {/* Job Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left Column - Job Information */}
                  <div className="space-y-4">
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <h4 className="font-semibold text-gray-700 mb-3 text-lg">Job Information</h4>
                      <div className="space-y-2">
                        <p><strong>Job Category:</strong> {jobDetails.jobCategory || "Not specified"}</p>
                        <p><strong>Experience Required:</strong> {jobDetails.experienceRequired || "0"} years</p>
                        <p><strong>Employment Type:</strong> {jobDetails.employmentType || "Not specified"}</p>
                        <p><strong>Vacancies:</strong> {jobDetails.vacancies || "Not specified"}</p>
                        {jobDetails.applicationDeadline && (
                          <p><strong>Application Deadline:</strong> {formatDateTime(jobDetails.applicationDeadline)}</p>
                        )}
                      </div>
                    </div>

                    <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                      <h4 className="font-semibold text-gray-700 mb-3 text-lg">Salary & Benefits</h4>
                      <div className="space-y-2">
                        <p className="text-lg font-semibold text-green-700">
                          {jobDetails.salaryMin} - {jobDetails.salaryMax} {jobDetails.salaryType}
                        </p>
                        {jobDetails.benefits && (
                          <div>
                            <p><strong>Benefits:</strong></p>
                            <p className="text-gray-600 mt-1">{jobDetails.benefits}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Column - Skills & Requirements */}
                  <div className="space-y-4">
                    <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                      <h4 className="font-semibold text-gray-700 mb-3 text-lg">Skills Required</h4>
                      <p className="text-gray-700">{jobDetails.skillsRequired}</p>
                    </div>

                    {jobDetails.requirements && (
                      <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                        <h4 className="font-semibold text-gray-700 mb-3 text-lg">Requirements</h4>
                        <p className="text-gray-600 whitespace-pre-line">{jobDetails.requirements}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Job Description */}
                {jobDetails.description && (
                  <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <h4 className="font-semibold text-gray-700 mb-3 text-lg">Job Description</h4>
                    <p className="text-gray-600 whitespace-pre-line leading-relaxed">{jobDetails.description}</p>
                  </div>
                )}

                {/* Responsibilities */}
                {jobDetails.responsibilities && (
                  <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                    <h4 className="font-semibold text-gray-700 mb-3 text-lg">Responsibilities</h4>
                    <p className="text-gray-600 whitespace-pre-line">{jobDetails.responsibilities}</p>
                  </div>
                )}

                {/* Additional Information */}
                <div className="bg-gray-100 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-700 mb-3 text-lg">Additional Information</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <p><strong>Posted Date:</strong> {formatDateTime(jobDetails.createdAt)}</p>
                    {jobDetails.updatedAt && (
                      <p><strong>Last Updated:</strong> {formatDateTime(jobDetails.updatedAt)}</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                Unable to load job details. Please try again.
              </div>
            )}

            {/* Apply Button */}
            <div className="mt-8 flex justify-end space-x-4">
              <button
                onClick={closeJobDetails}
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-semibold"
              >
                Close
              </button>
              {appliedJobs.some((app) => app.job?.jobId === selectedJob.jobId) ? (
                <button
                  disabled
                  className="px-6 py-3 bg-green-600 text-white rounded-lg cursor-not-allowed font-semibold"
                >
                  ✓ Already Applied
                </button>
              ) : (
                <button
                  onClick={() => {
                    handleApply(selectedJob.jobId);
                    closeJobDetails();
                  }}
                  className="px-6 py-3 bg-black text-white rounded-lg hover:bg-gray-800 transition font-semibold"
                >
                  Apply Now
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Search and Filter UI Component
  const renderSearchAndFilter = () => (
    <div className="mb-6 space-y-4">
      {/* Search Bar */}
      <div className="flex gap-4">
        <div className="flex-1 relative">
          <input
            type="text"
            placeholder="Search jobs by title, skills, company..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery("");
                setFilteredJobs(allJobs);
              }}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          )}
        </div>
        <button
          onClick={handleSearch}
          className="px-6 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition"
        >
          Search
        </button>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
        >
          {showFilters ? "Hide Filters" : "Show Filters"}
        </button>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
            {/* Location */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Location
              </label>
              <input
                type="text"
                placeholder="City, State"
                value={filters.location}
                onChange={(e) => setFilters({ ...filters, location: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-black focus:border-transparent"
              />
            </div>

            {/* Experience Required */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Experience (years)
              </label>
              <input
                type="number"
                placeholder="Minimum experience"
                min="0"
                value={filters.experienceRequired}
                onChange={(e) => setFilters({ ...filters, experienceRequired: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-black focus:border-transparent"
              />
            </div>

            {/* Job Category */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Job Category
              </label>
              <input
                type="text"
                placeholder="e.g., IT, Marketing, Sales"
                value={filters.jobCategory}
                onChange={(e) => setFilters({ ...filters, jobCategory: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-black focus:border-transparent"
              />
            </div>

            {/* Work Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Work Type
              </label>
              <select
                value={filters.workType}
                onChange={(e) => setFilters({ ...filters, workType: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-black focus:border-transparent"
              >
                <option value="">Any Type</option>
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Remote">Remote</option>
                <option value="Onsite">Onsite</option>
              </select>
            </div>

            {/* Minimum Salary */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Minimum Salary
              </label>
              <input
                type="number"
                placeholder="Minimum salary"
                min="0"
                step="1000"
                value={filters.salaryMin}
                onChange={(e) => setFilters({ ...filters, salaryMin: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-black focus:border-transparent"
              />
            </div>

            {/* Posted After */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Posted After
              </label>
              <input
                type="date"
                value={filters.postedAfter}
                onChange={(e) => setFilters({ ...filters, postedAfter: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-black focus:border-transparent"
              />
            </div>
          </div>

          {/* Filter Actions */}
          <div className="flex gap-3">
            <button
              onClick={handleFilter}
              className="px-6 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition"
            >
              Apply Filters
            </button>
            <button
              onClick={handleResetFilters}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
            >
              Reset Filters
            </button>
            <button
              onClick={() => {
                handleResetFilters();
                setFilteredJobs(allJobs);
              }}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
            >
              Show All Jobs
            </button>
          </div>
        </div>
      )}

      {/* Results Count */}
      {!loading && (
        <div className="text-sm text-gray-600">
          Showing {filteredJobs.length} of {allJobs.length} jobs
          {searchQuery && ` for "${searchQuery}"`}
        </div>
      )}
    </div>
  );

  // Render sections
  const renderSection = () => {
    switch (activeSection) {
      case "allJobs":
        return (
          <div>
           
            
            {/* Search and Filter Component */}
            {renderSearchAndFilter()}

            {loading && <p className="text-center py-4">Loading jobs...</p>}
            {!loading && filteredJobs.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                No jobs found. Try adjusting your search or filters.
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredJobs.map((job) => {
                const alreadyApplied = appliedJobs.some((app) => app.job?.jobId === job.jobId);
                return (
                  <div key={job.jobId} className="bg-white shadow-md rounded-lg p-6 hover:shadow-lg transition flex flex-col">
                    <h3 className="text-xl font-bold mb-2">{job.title}</h3>
                    <p className="text-gray-600 mb-2">{job.provider?.name}</p>
                    <p className="text-sm mb-1"><strong>Skills:</strong> {job.skillsRequired}</p>
                    <p className="text-sm mb-1"><strong>Location:</strong> {job.location}</p>
                    <p className="text-sm mb-3"><strong>Salary:</strong> {job.salaryMin} - {job.salaryMax} {job.salaryType}</p>
                    
                    <div className="mt-auto space-y-2">
                      <button
                        onClick={() => handleMoreInfo(job)}
                        className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition"
                      >
                        More Info
                      </button>
                      <button
                        onClick={() => handleApply(job.jobId)}
                        disabled={alreadyApplied}
                        className={`w-full px-4 py-2 rounded ${alreadyApplied ? "bg-gray-400 cursor-not-allowed" : "bg-black text-white hover:bg-gray-800"}`}
                      >
                        {alreadyApplied ? "Applied" : "Apply"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case "appliedJobs":
        return (
          <div>
            <h2 className="text-2xl font-bold mb-4">Applied Jobs</h2>
            {appliedJobs.length === 0 ? (
              <p>No applied jobs yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {appliedJobs.map((app) => (
                  <div key={app.applicationId} className="bg-white shadow-md rounded-lg p-6 hover:shadow-lg transition">
                    <h3 className="text-xl font-bold">{app.job?.title}</h3>
                    <p className="text-gray-600">{app.job?.provider?.name}</p>
                    <p className="text-sm mb-1"><strong>Skills:</strong> {app.job?.skillsRequired}</p>
                    <p className="text-sm mb-1"><strong>Location:</strong> {app.job?.location}</p>
                    <p className="text-sm mb-1"><strong>Salary:</strong> {app.job?.salaryMin} - {app.job?.salaryMax} {app.job?.salaryType}</p>
                    <p className="text-sm mb-1"><strong>Status:</strong> {app.status}</p>
                    <p className="text-xs text-gray-400 mb-1">Applied At: {formatDateTime(app.appliedAt)}</p>
                    {app.shortlistedAt && <p className="text-xs text-blue-500 mb-1">Shortlisted At: {formatDateTime(app.shortlistedAt)}</p>}
                    {app.hiredAt && <p className="text-xs text-green-500 mb-1">Hired At: {formatDateTime(app.hiredAt)}</p>}
                    {app.rejectedAt && <p className="text-xs text-red-500 mb-1">Rejected At: {formatDateTime(app.rejectedAt)}</p>}

                    {app.status === "Pending" && (
                      <>
                        {!withdrawConfirm[app.applicationId] ? (
                          <button
                            onClick={() => setWithdrawConfirm({ ...withdrawConfirm, [app.applicationId]: true })}
                            className="mt-1 bg-gray-800 text-white px-4 py-2 rounded  transition"
                          >
                            Withdraw
                          </button>
                        ) : (
                          <div className="mt-1 flex gap-2">
                            <button
                              onClick={() => handleWithdraw(app.applicationId)}
                              className="bg-gray-900 text-white px-4 py-2 rounded  transition"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setWithdrawConfirm({ ...withdrawConfirm, [app.applicationId]: false })}
                              className="bg-gray-400 text-black px-4 py-2 rounded hover:bg-gray-500 transition"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case "profile":
        return (
          <div>
            <h2 className="text-2xl font-bold mb-4">My Profile</h2>
            {!profile ? (
              <p>Loading...</p>
            ) : (
              <div className="bg-white p-6 rounded-lg shadow-md max-w-lg">
                <p><strong>Name:</strong> {profile.name}</p>
                <p><strong>Email:</strong> {profile.email}</p>
                <p><strong>Phone:</strong> {profile.phoneNumber}</p>
                <p><strong>Skills:</strong> {profile.skills || "N/A"}</p>
                <p><strong>Experience:</strong> {profile.experience || "N/A"}</p>
                <p><strong>Aadhaar:</strong> {profile.aadhaarNumber}</p>
              </div>
            )}
          </div>
        );

      default:
        return <div>Select a section</div>;
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
      {/* Sidebar - Fixed position */}
      <aside className="w-64 bg-black text-white flex flex-col py-8 px-6 shadow-lg sticky top-0 h-screen">
        <div className="mb-8 text-3xl font-extrabold tracking-wide text-center">Jobs Portal</div>
        <nav className="flex-1 mb-8">
          {sections.map((section) => (
            <button
              key={section.key}
              onClick={() => setActiveSection(section.key)}
              className={`w-full text-left px-4 py-3 rounded-lg mb-2 font-semibold transition-colors duration-150 ${activeSection === section.key ? "bg-white text-black border-l-4 border-black" : "bg-black text-white hover:bg-gray-800"}`}
            >
              {section.label}
            </button>
          ))}
        </nav>
        <button onClick={handleLogout} className="w-full bg-white text-black px-4 py-3 rounded-lg font-bold shadow hover:bg-gray-200 transition">
          Logout
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        <header className="flex items-center justify-between px-10 py-6 border-b border-gray-300 bg-white shadow-sm">
          <div>
            <h1 className="text-4xl font-extrabold tracking-wide">Dashboard</h1>
            {user.name && (
              <p className="text-lg text-gray-600 mt-1">Welcome back, {user.name}</p>
            )}
          </div>
          <div className="flex flex-col items-end">
            {user.name && <span className="font-bold text-lg">{user.name}</span>}
            <span className="text-sm text-gray-500">{user.role?.toUpperCase() || "SEEKER"}</span>
          </div>
        </header>
        <main className="p-10">{renderSection()}</main>
      </div>

      {/* Job Details Modal */}
      <JobDetailsModal />
    </div>
  );
};

export default SeekerDashboard;