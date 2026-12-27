import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import VoterLogin from './pages/VoterLogin';
import VotingBooth from './pages/VotingBooth';
import AdminPanel from './pages/AdminPanel';

// Menggunakan HashRouter agar routing (/#/, /#/vote, /#/admin) selalu aman di GitHub Pages
export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<VoterLogin />} />
        <Route path="/vote" element={<VotingBooth />} />
        <Route path="/admin" element={<AdminPanel />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
