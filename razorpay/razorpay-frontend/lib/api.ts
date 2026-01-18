export async function apiFetch(path: string, options?: RequestInit) {
  console.log(`${process.env.NEXT_PUBLIC_API_URL}${path}`)
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "Authorization":
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJuYW1lIjoiYW1leSBjbGllbnQiLCJjbGllbnRJZCI6IjY5NTNhZDczYTJhNzM0NTBkZGI1NzU1OCIsImVtYWlsIjoiYW1leUBjbGllbnQuY29tIiwicm9sZSI6ImNsaWVudCIsImlhdCI6MTc2Nzg2MzUzNywiZXhwIjoxNzcwNDU1NTM3fQ.kQlOSzuEGG8ALbtVTcZtMJfVC08X1JOgRZosO4yMNvs",
    },
    ...options,
  });

  return res.json();
}
