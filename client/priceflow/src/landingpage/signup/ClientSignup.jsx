import {api} from "../../api";
// src/landingpage/signup/ClientSignup.js


import { useNavigate } from "react-router-dom";

function ClientSignup() {
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const button = form.querySelector("button")
    button.disabled = true
    try {
      const {role} = await api("auth/signup", {
        role: "client", ...Object.fromEntries(new FormData(form))
      })
      navigate("/"+role+"/dashboard", {replace:true})
    } catch (error) { alert(error.message) }
    finally { button.disabled = false }
  }

  return (
    <div className="flex justify-center items-center h-screen bg-gray-200">
      <div className="w-1/3 p-8 bg-white rounded shadow-lg">
        <h2 className="text-2xl mb-4">Client Sign Up</h2>
        <form onSubmit={handleSubmit}>
          <input
            name="email" type="email"
            placeholder="Email"
            className="w-full p-2 mb-4 border border-gray-300 rounded"
            required
          />
          <input
            name="password" minLength={10} maxLength={128} type="password"
            placeholder="Password"
            className="w-full p-2 mb-4 border border-gray-300 rounded"
            required
          />
          <button
            type="submit"
            className="w-full p-2 bg-green-500 text-white rounded"
          >
            Sign Up
          </button>
        </form>
      </div>
    </div>
  );
}

export default ClientSignup;
