import './globals.css';

export const metadata = {
  title: 'Human Atlas | Interactive 3D Anatomy',
  description: 'Explore the human body in 3D. Study organs, body systems and cells in an interactive anatomy atlas.',
};

export default function RootLayout({children}) {
  return <html lang="en"><body>{children}</body></html>;
}
