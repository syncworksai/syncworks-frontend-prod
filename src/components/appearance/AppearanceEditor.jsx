import React, { useState } from "react";
import { defaults, options } from "./preferences.mjs";
import { attributes, useAppearance } from "./useAppearance";

export default function AppearanceEditor({ children }) {
  const pilot = useAppearance();
  if (!pilot.key) return children;
  return <Editor key={pilot.key + JSON.stringify(pilot.saved)} saved={pilot.saved} apply={pilot.apply}>{children}</Editor>;
}

function Editor({ saved, apply, children }) {
  const [draft, setDraft] = useState(saved);
  const [phone, setPhone] = useState(false);
  const [error, setError] = useState(false);
  const classic = draft.look === "classic";
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  function change(next) { setDraft(next); setError(false); }
  return <div className="cl-editor">
    {Object.entries(options).map(([key, choices]) => (classic || key === "look") &&
      <fieldset key={key}>
        <legend>{key === "mode" ? "Display mode" : key}</legend>
        <div className="cl-choices">{Object.entries(choices).map(([id, label]) =>
          <button type="button" key={id} aria-pressed={draft[key] === id}
            onClick={() => change({ ...draft, [key]: id })}>
            {key === "theme" && <span aria-hidden="true" style={{backgroundImage: id === "solid" ? "none" : 'url("/office-themes/' + id + '-preview.webp")'}} />}
            {key === "look" && <i aria-hidden="true" className={"cl-thumb-" + id} />}
            {label}
          </button>)}</div>
      </fieldset>)}
    {classic && <>
      <div className="cl-choices">{["Desktop", "Mobile"].map((name, i) =>
        <button key={name} type="button" aria-pressed={phone === Boolean(i)} onClick={() => setPhone(Boolean(i))}>{name}</button>)}</div>
      <div className="cl-preview" data-phone={phone} {...attributes(draft)} aria-label="Sample schedule">
        {!phone && <aside>Overview<br/>Calendar<br/>Tasks</aside>}
        <div><strong>Today’s schedule</strong>
          {["Team check-in", "AC repair", "Property tour"].map((title, i) =>
            <div className="cl-line" key={title}><time>{["9:00 AM","10:00 AM","2:00 PM"][i]}</time>{title}</div>)}
        </div>
      </div>
    </>}
    <div className="cl-choices">
      <button type="button" disabled={!dirty} onClick={() => setError(!apply(draft))}>Apply changes</button>
      <button type="button" disabled={!dirty} onClick={() => change(saved)}>Cancel</button>
      <button type="button" onClick={() => change(defaults)}>Restore pilot defaults</button>
    </div>
    <small role="status">{error ? "Could not save. Allow browser storage and retry." : dirty ? "Preview only. Apply to save on this device." : options.look[saved.look] + " active on this device."}</small>
    {!classic && saved.look === "original" && children}
  </div>;
}
