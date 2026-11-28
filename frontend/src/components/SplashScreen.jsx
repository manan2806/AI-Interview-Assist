
import React, { useEffect, useState } from "react";
import "./SplashScreen.css";

function SplashScreen({ onComplete }) {
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        const duration = 5000;
        const startTime = Date.now();

        const interval = setInterval(() => {
            const elapsed = Date.now() - startTime;
            const percentage = Math.min(
                (elapsed / duration) * 100,
                100
            );

            setProgress(percentage);

            if (elapsed >= duration) {
                clearInterval(interval);
                setProgress(100);
                onComplete();
            }
        }, 30);

        return () => clearInterval(interval);
    }, [onComplete]);

    return (
        <div className="splash-container">
            <div className="splash-content">

                {/* Logo */}
                <div className="splash-logo-wrapper">
                    <img
                        src="/ai-interview-assist-logo.png"
                        alt="AI Interview Assist"
                        className="splash-logo"
                    />
                </div>

                {/* Progress Section */}
                <div className="splash-loading">
                    <h2>Preparing Your Interview Experience...</h2>

                    <p className="splash-subtitle">
                        AI Powered Interview Preparation
                    </p>

                    <div className="splash-progress-background">
                        <div
                            className="splash-progress-fill"
                            style={{ width: `${progress}%` }}
                        />
                    </div>

                    <div className="splash-progress-info">
                        <span>Getting Everything Ready...</span>
                        <strong>{Math.floor(progress)}%</strong>
                    </div>
                </div>

                {/* Features */}
                <div className="splash-features">
                    <div className="splash-feature">
                        <span>✦</span>
                        AI Powered
                    </div>

                    <div className="splash-feature-divider" />

                    <div className="splash-feature">
                        <span>◈</span>
                        Smart Practice
                    </div>

                    <div className="splash-feature-divider" />

                    <div className="splash-feature">
                        <span>✓</span>
                        Better Results
                    </div>
                </div>

                {/* Footer */}
                <div className="splash-footer">
                    <p>
                        Trust <span>•</span> Practise <span>•</span> Success
                    </p>

                    <small>
                        POWERED BY ARTIFICIAL INTELLIGENCE
                    </small>
                </div>

            </div>
        </div>
    );
}

export default SplashScreen;
