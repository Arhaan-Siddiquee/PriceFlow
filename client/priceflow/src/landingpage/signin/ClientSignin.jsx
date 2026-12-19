import {api} from "../../api";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

function ClientSignin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  // Handle form submit
  const handleSubmit = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const button = form.querySelector("button")
    button.disabled = true
    try {
      const {role} = await api("auth/signin", {
        role: "client", ...Object.fromEntries(new FormData(form))
      })
      navigate("/"+role+"/dashboard", {replace:true})
    } catch (error) { alert(error.message) }
    finally { button.disabled = false }
  }

  return (
    <div className="flex justify-center items-center h-screen bg-gray-200">
      <div className="w-1/3 p-8 bg-white rounded shadow-lg">
        <h2 className="text-2xl font-semibold mb-4">Client Sign In</h2>
        <form onSubmit={handleSubmit}>
          <input
            name="email" type="email"
            placeholder="Email"
            className="w-full p-2 mb-4 border border-gray-300 rounded"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            name="password" minLength={10} maxLength={128} type="password"
            placeholder="Password"
            className="w-full p-2 mb-4 border border-gray-300 rounded"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="submit"
            className="w-full p-2 bg-green-500 text-white rounded"
          >
            Sign In
          </button>
        </form>
        <div className="mt-4 text-center">
          <p>
            Don’t have an account?{" "}
            <Link to="/signup/client" className="text-green-500 hover:underline">
              Do a signup instead
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default ClientSignin;
