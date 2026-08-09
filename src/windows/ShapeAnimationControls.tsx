import { AnimationTarget, PanAxis, Shape, ShapeAnimations } from "../shared/types";

interface ShapeAnimationControlsProps {
  animations: ShapeAnimations;
  /** Lines have no media, so media-only options are hidden for them. */
  hasMedia: boolean;
  onUpdate: (patch: Partial<Shape>) => void;
}

const TARGETS: { value: AnimationTarget; label: string }[] = [
  { value: "media", label: "Image" },
  { value: "stroke", label: "Stroke" },
  { value: "both", label: "Both" },
];

function TargetSelect({
  value,
  onChange,
}: {
  value: AnimationTarget;
  onChange: (target: AnimationTarget) => void;
}) {
  return (
    <div className="field-label">
      <span>Applies to</span>
      <select value={value} onChange={(e) => onChange(e.target.value as AnimationTarget)}>
        {TARGETS.map((target) => (
          <option key={target.value} value={target.value}>
            {target.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ShapeAnimationControls({ animations, hasMedia, onUpdate }: ShapeAnimationControlsProps) {
  function patch(part: Partial<ShapeAnimations>) {
    onUpdate({ animations: { ...animations, ...part } });
  }

  const { strobe, colorSlide, pan, rotation, scalePingPong } = animations;

  return (
    <div className="animation-controls">
      <div className="param-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={strobe.enabled}
            onChange={(e) => patch({ strobe: { ...strobe, enabled: e.target.checked } })}
          />
          Strobe
        </label>
        {strobe.enabled && (
          <>
            <div className="field-label">
              <span>Frequency ({strobe.frequency.toFixed(1)} Hz)</span>
              <input
                type="range"
                min={0.5}
                max={20}
                step={0.5}
                value={strobe.frequency}
                onChange={(e) => patch({ strobe: { ...strobe, frequency: Number(e.target.value) } })}
              />
            </div>
            <TargetSelect
              value={strobe.target}
              onChange={(target) => patch({ strobe: { ...strobe, target } })}
            />
          </>
        )}
      </div>

      <div className="param-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={colorSlide.enabled}
            onChange={(e) => patch({ colorSlide: { ...colorSlide, enabled: e.target.checked } })}
          />
          Colour slide
        </label>
        {colorSlide.enabled && (
          <>
            <div className="field-label">
              <span>Speed ({colorSlide.speed.toFixed(2)} turn/s)</span>
              <input
                type="range"
                min={0.01}
                max={2}
                step={0.01}
                value={colorSlide.speed}
                onChange={(e) => patch({ colorSlide: { ...colorSlide, speed: Number(e.target.value) } })}
              />
            </div>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={colorSlide.pingPong}
                onChange={(e) => patch({ colorSlide: { ...colorSlide, pingPong: e.target.checked } })}
              />
              Ping-pong
            </label>
            <TargetSelect
              value={colorSlide.target}
              onChange={(target) => patch({ colorSlide: { ...colorSlide, target } })}
            />
          </>
        )}
      </div>

      <div className="param-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={rotation.enabled}
            onChange={(e) => patch({ rotation: { ...rotation, enabled: e.target.checked } })}
          />
          Rotate
        </label>
        {rotation.enabled && (
          <div className="field-label">
            <span>Speed ({rotation.speed.toFixed(2)} turn/s)</span>
            <input
              type="range"
              min={-2}
              max={2}
              step={0.05}
              value={rotation.speed}
              onChange={(e) => patch({ rotation: { ...rotation, speed: Number(e.target.value) } })}
            />
          </div>
        )}
      </div>

      <div className="param-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={scalePingPong.enabled}
            onChange={(e) => patch({ scalePingPong: { ...scalePingPong, enabled: e.target.checked } })}
          />
          Scale ping-pong
        </label>
        {scalePingPong.enabled && (
          <>
            <div className="field-label">
              <span>Start size ({scalePingPong.startScale.toFixed(2)}×)</span>
              <input
                type="range"
                min={0.1}
                max={4}
                step={0.05}
                value={scalePingPong.startScale}
                onChange={(e) =>
                  patch({ scalePingPong: { ...scalePingPong, startScale: Number(e.target.value) } })
                }
              />
            </div>
            <div className="field-label">
              <span>End size ({scalePingPong.endScale.toFixed(2)}×)</span>
              <input
                type="range"
                min={0.1}
                max={4}
                step={0.05}
                value={scalePingPong.endScale}
                onChange={(e) =>
                  patch({ scalePingPong: { ...scalePingPong, endScale: Number(e.target.value) } })
                }
              />
            </div>
            <div className="field-label">
              <span>Speed ({scalePingPong.speed.toFixed(2)})</span>
              <input
                type="range"
                min={0.05}
                max={4}
                step={0.05}
                value={scalePingPong.speed}
                onChange={(e) =>
                  patch({ scalePingPong: { ...scalePingPong, speed: Number(e.target.value) } })
                }
              />
            </div>
          </>
        )}
      </div>

      {hasMedia && (
        <div className="param-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={pan.enabled}
              onChange={(e) => patch({ pan: { ...pan, enabled: e.target.checked } })}
            />
            Pan media
          </label>
          {pan.enabled && (
            <>
              <div className="field-label">
                <span>Axis</span>
                <select
                  value={pan.axis}
                  onChange={(e) => patch({ pan: { ...pan, axis: e.target.value as PanAxis } })}
                >
                  <option value="horizontal">Horizontal</option>
                  <option value="vertical">Vertical</option>
                </select>
              </div>
              <div className="field-label">
                <span>Speed ({pan.speed.toFixed(2)}×/s)</span>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={0.05}
                  value={pan.speed}
                  onChange={(e) => patch({ pan: { ...pan, speed: Number(e.target.value) } })}
                />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
