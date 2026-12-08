import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';

export function NotFound() {
  return (
    <div className="page spinner-center" style={{ flexDirection: 'column' }}>
      <EmptyState icon={Compass} title="Page not found" message="The page you're looking for doesn't exist." />
      <Link to="/dashboard">
        <Button>Back to Dashboard</Button>
      </Link>
    </div>
  );
}

export default NotFound;
