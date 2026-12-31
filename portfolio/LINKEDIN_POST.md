# Project announcement draft

What happens when the nearest ambulance is unavailable, a road closes or two vehicles request the same signal?

I built ResQ Neural to explore those questions in a browser. It uses OpenStreetMap extracts of San Francisco and Madurai with fictional ambulances, traffic and hospitals. You can review a report, approve a simulated dispatch, watch the transfer and replay the decisions.

One lesson came from testing local AI. On 24 held-out Madurai reports, Qwen3 4B matched the expected location in 17 cases. The reviewed pipeline got 23 right, and the rules alone reached the same score. That result made it important to show where each suggestion came from and keep the operator in control.

I also tested English, Tamil, Romanized Tamil and mixed text. Whisper Base struggled with synthetic Tamil speech, so the demo keeps typing available.

This is an educational simulation. Its results describe fictional missions only.

#TypeScript #GIS #LocalAI #WebDevelopment
