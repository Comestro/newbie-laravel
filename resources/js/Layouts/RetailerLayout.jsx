import React from 'react';
import PanelLayout from './PanelLayout';
import RetailerSidebar from '../Components/RetailerSidebar';
import NotificationBell from '../Components/NotificationBell';
import LoyaltyCoinPill from '../Components/LoyaltyCoinPill';

export default function RetailerLayout({ children, title, subtitle, action, headerActions }) {
    return (
        <PanelLayout
            sidebar={<RetailerSidebar />}
            title={title}
            subtitle={subtitle}
            action={action || headerActions}
            headerRight={(
                <div className="flex items-center gap-2">
                    <LoyaltyCoinPill />
                    <NotificationBell />
                </div>
            )}
        >
            {children}
        </PanelLayout>
    );
}
