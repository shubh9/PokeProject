import { useEffect, useState } from "react";

function App() {
  const [connected, setConnected] = useState<boolean>(false);
  interface EmailSummary {
    id?: string;
    subject: string;
    body: string;
    isRead: boolean;
  }

  const [emails, setEmails] = useState<EmailSummary[]>([]);
  const [form, setForm] = useState({ to: "", subject: "", text: "" });

  // Fetch a fun hello message from the API so we know it's alive
  useEffect(() => {
    fetch("http://localhost:4000/api/hello")
      .then((res) => res.json())
      .then((data) => console.log(data.message))
      .catch(() => undefined);
  }, []);

  // On mount check if we already have a session cookie – try loading emails
  useEffect(() => {
    fetch("http://localhost:4000/api/emails", { credentials: "include" })
      .then(async (res) => {
        if (res.status === 401) return;
        const data = await res.json();
        setConnected(true);
        setEmails(data ?? []);
        console.log(data);
      })
      .catch(() => undefined);
  }, []);

  const handleLogin = async () => {
    const res = await fetch("http://localhost:4000/api/auth/google", {
      credentials: "include",
    });
    const { url } = await res.json();
    window.location.href = url;
  };

  const handleSend = async () => {
    await fetch("http://localhost:4000/api/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(form),
    });
    alert("Email sent!");
    setForm({ to: "", subject: "", text: "" });
  };

  return (
    <div style={{ fontFamily: "sans-serif", padding: "2rem" }}>
      <h1>Gmail OAuth Demo</h1>

      {!connected ? (
        <button
          onClick={handleLogin}
          style={{ fontSize: "1rem", padding: "0.5rem 1rem" }}
        >
          Login with Google
        </button>
      ) : (
        <>
          <h2>Send an Email</h2>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.5rem",
              maxWidth: 400,
            }}
          >
            <input
              placeholder="Recipient"
              value={form.to}
              onChange={(e) => setForm({ ...form, to: e.target.value })}
            />
            <input
              placeholder="Subject"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            />
            <textarea
              placeholder="Message"
              value={form.text}
              onChange={(e) => setForm({ ...form, text: e.target.value })}
              rows={5}
            />
            <button onClick={handleSend}>Send</button>
          </div>

          <h2 style={{ marginTop: "2rem" }}>Latest Emails</h2>
          <ul style={{ listStyle: "none", padding: 0 }}>
            {emails.map((m) => (
              <li
                key={m.id}
                style={{
                  border: "1px solid #ccc",
                  marginBottom: "0.5rem",
                  padding: "0.5rem",
                  background: m.isRead ? "#f9f9f9" : "#e6f7ff",
                }}
              >
                <strong>{m.subject}</strong>
                <p style={{ whiteSpace: "pre-wrap" }}>{m.body}</p>
                <em>{m.isRead ? "Read" : "Unread"}</em>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default App;
