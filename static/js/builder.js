let resumeId = null, expCount = 0, eduCount = 0, projCount = 0;
let currentPhotoUrl = '';

// ── Init ──────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  resumeId = params.get('id');
  if (resumeId) await loadResume(resumeId);
  else { addExperience(); addEducation(); }
  updatePreview();
});

// ── Photo Upload ──────────────────────────────────────────
async function uploadPhoto(input) {
  const file = input.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append('photo', file);

  const previewCircle = document.getElementById('photo-preview');
  previewCircle.innerHTML = '<small>Uploading...</small>';

  try {
    const res = await fetch('/api/upload-photo', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.url) {
      currentPhotoUrl = data.url;
      previewCircle.innerHTML = `<img src="${data.url}" alt="photo">`;
      updatePreview();
    }
  } catch(e) {
    previewCircle.innerHTML = '<small>Failed</small>';
  }
}

// ── Dynamic Sections ──────────────────────────────────────
function addExperience(data = {}) {
  const id = ++expCount;
  document.getElementById('exp-list').insertAdjacentHTML('beforeend', `
    <div class="entry-card" id="exp-${id}">
      <button class="entry-remove" onclick="this.closest('.entry-card').remove();updatePreview()">✕</button>
      <input class="field" placeholder="Job Title" data-key="title" value="${data.title||''}" oninput="updatePreview()">
      <input class="field" placeholder="Company Name" data-key="company" value="${data.company||''}" oninput="updatePreview()">
      <input class="field" placeholder="Duration (e.g. Jan 2022 – Present)" data-key="date" value="${data.date||''}" oninput="updatePreview()">
      <textarea class="field" rows="3" placeholder="Responsibilities and achievements..." data-key="desc" oninput="updatePreview()">${data.desc||''}</textarea>
    </div>`);
}

function addEducation(data = {}) {
  const id = ++eduCount;
  document.getElementById('edu-list').insertAdjacentHTML('beforeend', `
    <div class="entry-card" id="edu-${id}">
      <button class="entry-remove" onclick="this.closest('.entry-card').remove();updatePreview()">✕</button>
      <input class="field" placeholder="Degree / Qualification" data-key="degree" value="${data.degree||''}" oninput="updatePreview()">
      <input class="field" placeholder="Institution Name" data-key="school" value="${data.school||''}" oninput="updatePreview()">
      <input class="field" placeholder="Year (e.g. 2018 – 2022)" data-key="year" value="${data.year||''}" oninput="updatePreview()">
      <input class="field" placeholder="Grade / GPA (optional)" data-key="grade" value="${data.grade||''}" oninput="updatePreview()">
    </div>`);
}

function addProject(data = {}) {
  const id = ++projCount;
  document.getElementById('proj-list').insertAdjacentHTML('beforeend', `
    <div class="entry-card" id="proj-${id}">
      <button class="entry-remove" onclick="this.closest('.entry-card').remove();updatePreview()">✕</button>
      <input class="field" placeholder="Project Name" data-key="name" value="${data.name||''}" oninput="updatePreview()">
      <input class="field" placeholder="Technologies (e.g. Python, Flask, SQLite)" data-key="tech" value="${data.tech||''}" oninput="updatePreview()">
      <textarea class="field" rows="2" placeholder="Brief description..." data-key="desc" oninput="updatePreview()">${data.desc||''}</textarea>
    </div>`);
}

// ── Collect Data ──────────────────────────────────────────
function collectData() {
  const g = id => document.getElementById(id)?.value.trim() || '';
  return {
    name: g('f-name'), title: g('f-title'), email: g('f-email'),
    phone: g('f-phone'), location: g('f-location'),
    linkedin: g('f-linkedin'), github: g('f-github'),
    summary: g('f-summary'), skills: g('f-skills'), certs: g('f-certs'),
    experiences: [...document.querySelectorAll('#exp-list .entry-card')].map(c => ({
      title: c.querySelector('[data-key="title"]')?.value.trim()||'',
      company: c.querySelector('[data-key="company"]')?.value.trim()||'',
      date: c.querySelector('[data-key="date"]')?.value.trim()||'',
      desc: c.querySelector('[data-key="desc"]')?.value.trim()||'',
    })),
    education: [...document.querySelectorAll('#edu-list .entry-card')].map(c => ({
      degree: c.querySelector('[data-key="degree"]')?.value.trim()||'',
      school: c.querySelector('[data-key="school"]')?.value.trim()||'',
      year: c.querySelector('[data-key="year"]')?.value.trim()||'',
      grade: c.querySelector('[data-key="grade"]')?.value.trim()||'',
    })),
    projects: [...document.querySelectorAll('#proj-list .entry-card')].map(c => ({
      name: c.querySelector('[data-key="name"]')?.value.trim()||'',
      tech: c.querySelector('[data-key="tech"]')?.value.trim()||'',
      desc: c.querySelector('[data-key="desc"]')?.value.trim()||'',
    })),
  };
}

// ── Live Preview ──────────────────────────────────────────
function updatePreview() {
  const d = collectData();

  document.getElementById('pr-name').textContent  = d.name  || 'Your Name';
  document.getElementById('pr-title').textContent = d.title || 'Professional Title';

  // Photo / Initials
  const photoCircle = document.getElementById('pr-photo-circle');
  const initialsEl  = document.getElementById('pr-initials');
  if (currentPhotoUrl) {
    photoCircle.innerHTML = `<img src="${currentPhotoUrl}" alt="photo">`;
  } else {
    const initials = d.name ? d.name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2) : '?';
    photoCircle.innerHTML = `<span class="rp-photo-initials">${initials}</span>`;
  }

  // Contact
  const contactLines = [d.email, d.phone, d.location, d.linkedin, d.github].filter(Boolean);
  document.getElementById('pr-contact').innerHTML = contactLines.join(' &nbsp;·&nbsp; ');

  // Summary
  const sumEl = document.getElementById('pr-summary');
  sumEl.textContent = d.summary;
  document.getElementById('pr-summary-sec').style.display = d.summary ? '' : 'none';

  // Experience
  const expHtml = d.experiences.filter(e=>e.title||e.company).map(e=>`
    <div class="pr-entry">
      <div class="pr-entry-header">
        <span class="pr-entry-title">${e.title}</span>
        <span class="pr-entry-date">${e.date}</span>
      </div>
      <div class="pr-entry-company">${e.company}</div>
      <div class="pr-entry-desc">${e.desc.replace(/\n/g,'<br>')}</div>
    </div>`).join('');
  document.getElementById('pr-experience').innerHTML = expHtml;
  document.getElementById('pr-exp-sec').style.display = expHtml ? '' : 'none';

  // Education
  const eduHtml = d.education.filter(e=>e.degree||e.school).map(e=>`
    <div class="pr-entry">
      <div class="pr-entry-header">
        <span class="pr-entry-title">${e.degree}</span>
        <span class="pr-entry-date">${e.year}</span>
      </div>
      <div class="pr-entry-company">${e.school}${e.grade?' · '+e.grade:''}</div>
    </div>`).join('');
  document.getElementById('pr-education').innerHTML = eduHtml;
  document.getElementById('pr-edu-sec').style.display = eduHtml ? '' : 'none';

  // Skills
  const tags = d.skills.split(',').map(s=>s.trim()).filter(Boolean);
  document.getElementById('pr-skills').innerHTML = tags.map(s=>`<span class="skill-tag">${s}</span>`).join('');
  document.getElementById('pr-skills-sec').style.display = tags.length ? '' : 'none';

  // Projects
  const projHtml = d.projects.filter(p=>p.name).map(p=>`
    <div class="pr-project">
      <div class="pr-project-name">${p.name}</div>
      ${p.tech?`<div class="pr-project-tech">${p.tech}</div>`:''}
      <div class="pr-project-desc">${p.desc.replace(/\n/g,'<br>')}</div>
    </div>`).join('');
  document.getElementById('pr-projects').innerHTML = projHtml;
  document.getElementById('pr-proj-sec').style.display = projHtml ? '' : 'none';

  // Certs
  document.getElementById('pr-certs').textContent = d.certs;
  document.getElementById('pr-cert-sec').style.display = d.certs ? '' : 'none';
}

// ── Save ──────────────────────────────────────────────────
async function saveResume() {
  const data = collectData();
  const resumeName = document.getElementById('f-resume-name').value.trim() || data.name + ' Resume' || 'Untitled';
  const payload = { name: resumeName, data, photo: currentPhotoUrl };
  const btn = document.getElementById('saveBtn');
  btn.textContent = '⏳ Saving...';

  try {
    let res;
    if (resumeId) {
      res = await fetch('/api/resumes/'+resumeId, {
        method:'PUT', headers:{'Content-Type':'application/json'},
        body: JSON.stringify(payload)
      });
    } else {
      res = await fetch('/api/resumes', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      resumeId = json.id;
      history.replaceState(null,'','?id='+resumeId);
    }
    showToast('✅ Resume saved!');
  } catch(e) {
    showToast('❌ Save failed.');
  } finally {
    btn.textContent = '💾 Save';
  }
}

// ── Load ──────────────────────────────────────────────────
async function loadResume(id) {
  try {
    const res = await fetch('/api/resumes/'+id);
    const r = await res.json();
    const d = r.data;
    const set = (elId, val) => { const el=document.getElementById(elId); if(el) el.value=val||''; };
    set('f-name',d.name); set('f-title',d.title); set('f-email',d.email);
    set('f-phone',d.phone); set('f-location',d.location);
    set('f-linkedin',d.linkedin); set('f-github',d.github);
    set('f-summary',d.summary); set('f-skills',d.skills);
    set('f-certs',d.certs); set('f-resume-name',r.name);

    if (r.photo) {
      currentPhotoUrl = r.photo;
      document.getElementById('photo-preview').innerHTML = `<img src="${r.photo}" alt="photo">`;
    }
    (d.experiences||[]).forEach(e=>addExperience(e));
    (d.education||[]).forEach(e=>addEducation(e));
    (d.projects||[]).forEach(p=>addProject(p));
  } catch(e) { showToast('Could not load resume.'); }
}

// ── Print & Toast ─────────────────────────────────────────
function printResume() { window.print(); }

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}
