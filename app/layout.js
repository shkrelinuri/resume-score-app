import "./globals.css";

export const metadata = {
  title: "Resume Score: a free resume check | Hireability",
  description: "Upload a resume and get a score out of 100, with what to fix first. The file stays in your browser.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
