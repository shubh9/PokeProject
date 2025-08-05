import { useEffect, useState, FormEvent } from "react";

interface EmailForm {
  to: string;
  subject: string;
  text: string;
}

export default function GmailConnect() {
  const [connected, setConnected] = useState(false);
  const [form, setForm] = useState<EmailForm>({
    to: "",
    subject: "",
    text: "",
  });

  // Check if a session already exists
  useEffect(() => {
    fetch("/api/me")
      .then((res) => {
        if (res.ok) setConnected(true);
      })
      .catch(() => {
        // ignore – likely not connected yet
      });
  }, []);

  const handleConnect = async () => {
    try {
      const res = await fetch("/api/auth/google");
      if (!res.ok) throw new Error("Failed to initiate Google auth");
      const data: { url: string } = await res.json();
      // Redirect the user to Google OAuth consent screen
      window.location.href = data.url;
    } catch (err) {
      console.error(err);
      alert("Unable to start Google authentication flow");
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Failed to send email");
      alert("Email sent!");
    } catch (err) {
      console.error(err);
      alert("Unable to send email through Gmail");
    }
  };

  if (!connected) return <button onClick={handleConnect}>Connect Gmail</button>;

  return (
    <form
      onSubmit={handleSend}
      style={{ display: "flex", flexDirection: "column", gap: 8 }}
    >
      <input
        placeholder="to"
        value={form.to}
        onChange={(e) => setForm({ ...form, to: e.target.value })}
      />
      <input
        placeholder="subject"
        value={form.subject}
        onChange={(e) => setForm({ ...form, subject: e.target.value })}
      />
      <textarea
        placeholder="body"
        value={form.text}
        onChange={(e) => setForm({ ...form, text: e.target.value })}
      />
      <button type="submit">Send via Gmail</button>
    </form>
  );
}
