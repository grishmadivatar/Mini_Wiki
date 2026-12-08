import React from 'react';
import Card from '../common/Card.jsx';
import './StatCard.css';

export function StatCard({ label, value, icon: Icon, tone = 'default' }) {
  return (
    <Card className={`stat-card stat-card--${tone}`}>
      <div className="stat-card__icon">{Icon ? <Icon size={22} /> : null}</div>
      <div>
        <div className="stat-card__value">{value}</div>
        <div className="stat-card__label">{label}</div>
      </div>
    </Card>
  );
}

export default StatCard;
