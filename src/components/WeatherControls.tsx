import { useStore } from '../store';
import { useMapController } from '../mapContext';
import { FORECAST_HOURS } from '../services/openMeteo';

function clockTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function RadarTimeline() {
  const radar = useStore((s) => s.radar);
  const controller = useMapController();
  if (!radar || radar.frames.length < 2) return null;

  const frame = radar.frames[radar.index];
  const time = new Date(frame.time * 1000);

  return (
    <div className="weatherbar__row">
      <button
        className="weatherbar__play"
        onClick={() => controller?.setRadarPlaying(!radar.playing)}
        aria-label={radar.playing ? 'Pause radar' : 'Play radar'}
      >
        {radar.playing ? '❚❚' : '▶'}
      </button>

      <div className="weatherbar__track">
        <input
          type="range"
          min={0}
          max={radar.frames.length - 1}
          value={radar.index}
          onChange={(e) => controller?.setRadarFrame(Number(e.target.value))}
          aria-label="Radar time"
        />
        <div className="weatherbar__ticks">
          {radar.frames.map((f, i) => (
            <span key={f.time} className={`tick ${f.forecast ? 'tick--forecast' : ''} ${i === radar.index ? 'is-on' : ''}`} />
          ))}
        </div>
      </div>

      <div className="weatherbar__readout">
        <strong>{clockTime(time)}</strong>
        <span>{frame.forecast ? 'forecast' : 'observed'}</span>
      </div>
    </div>
  );
}

function ForecastSlider() {
  const hour = useStore((s) => s.forecastHour);
  const units = useStore((s) => s.units);
  const setForecastHour = useStore((s) => s.setForecastHour);
  const setUnits = useStore((s) => s.setUnits);
  const controller = useMapController();

  const target = new Date(Date.now() + hour * 3600_000);
  const label =
    hour === 0
      ? 'Now'
      : `+${hour}h · ${target.toLocaleDateString([], { weekday: 'short' })} ${clockTime(target)}`;

  return (
    <div className="weatherbar__row">
      <span className="weatherbar__label">🌡️ Forecast</span>

      <div className="weatherbar__track">
        <input
          type="range"
          min={0}
          max={FORECAST_HOURS}
          value={hour}
          onChange={(e) => {
            const next = Number(e.target.value);
            setForecastHour(next);
            controller?.setForecastHour(next);
          }}
          aria-label="Forecast hour"
        />
      </div>

      <div className="weatherbar__readout">
        <strong>{label}</strong>
      </div>

      <button
        className="weatherbar__units"
        onClick={() => {
          const next = units === 'metric' ? 'imperial' : 'metric';
          setUnits(next);
          controller?.setUnits(next);
        }}
      >
        {units === 'metric' ? '°C' : '°F'}
      </button>
    </div>
  );
}

export function WeatherControls() {
  const overlays = useStore((s) => s.overlays);
  const showRadar = overlays.includes('radar') || overlays.includes('clouds');
  const showForecast = overlays.includes('temperature');
  if (!showRadar && !showForecast) return null;

  return (
    <div className="weatherbar">
      {showForecast && <ForecastSlider />}
      {showRadar && <RadarTimeline />}
    </div>
  );
}
