// Personal training schedules and reminder center. All authorization is enforced by the Worker.
window.initMemberTraining = async function(authHeaders, me) {
  const panel = document.getElementById('training-panel');
  if (!panel) return;
  const $ = id => document.getElementById(id);
  const isManager = me.role === 'admin' || (me.role === 'staff' && me.staff_level === 'manager');
  const canSelfTrain = me.role === 'player' || me.role === 'community';
  const canUseSchedules = isManager || canSelfTrain;
  const form = $('training-form');
  const list = $('training-list');
  const note = $('training-role-note');
  const message = (id, text, error = false) => {
    const el = $(id);
    if (el) { el.textContent = text; el.style.color = error ? '#ff7b8d' : 'var(--muted)'; }
  };
  const api = async (path, options = {}) => {
    const response = await fetch(API_BASE + path, {
      ...options,
      headers: { ...authHeaders, ...(options.headers || {}), ...(options.body ? { 'Content-Type': 'application/json' } : {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Permintaan gagal');
    return data;
  };
  const make = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  };

  if (!canUseSchedules) {
    form.style.display = 'none';
    list.replaceChildren(make('p', 'Menu jadwal latihan tersedia untuk Player, Community, Manager, dan Admin.'));
    note.textContent = 'Akses jadwal tidak tersedia untuk role ini.';
  } else {
    note.textContent = isManager ? 'Mode Manager: tetapkan jadwal untuk anggota sesuai cakupan divisi.' : 'Mode latihan mandiri: jadwal hanya terlihat oleh akunmu dan Manager yang berwenang.';
    if (isManager) {
      $('training-target-wrap').style.display = 'block';
      $('training-target').required = true;
      try {
        const members = await api('/training/players');
        const select = $('training-target');
        select.replaceChildren(new Option('Pilih pemain/anggota', ''));
        members.forEach(member => {
          const label = (member.ign ? member.ign + ' — ' : '') + member.full_name + ' (' + member.role + ')';
          select.add(new Option(label, String(member.id)));
        });
      } catch (error) {
        message('training-form-message', error.message, true);
        $('training-submit').disabled = true;
      }
    } else {
      $('training-target-wrap').style.display = 'none';
    }
  }

  const loadSchedules = async () => {
    if (!canUseSchedules) return;
    try {
      const rows = await api('/training/schedules');
      list.replaceChildren();
      if (!rows.length) {
        list.append(make('p', 'Belum ada jadwal latihan.', 'muted'));
        return;
      }
      rows.forEach(item => {
        const card = make('article');
        card.style.cssText = 'padding:13px;border:1px solid var(--line);background:#17171d;display:grid;gap:7px';
        const heading = make('strong', item.title);
        const date = new Date(item.scheduled_at_utc);
        const dateText = new Intl.DateTimeFormat('id-ID', { timeZone: item.timezone || 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }).format(date);
        const details = make('small', item.training_type + ' · ' + item.duration_minutes + ' menit · ' + dateText);
        details.style.color = 'var(--muted)';
        const owner = make('small', isManager ? 'Untuk: ' + (item.player_ign || item.player_name) : 'Dibuat oleh: ' + item.creator_name);
        owner.style.color = 'var(--muted)';
        const status = make('small', 'Status: ' + item.status);
        status.style.color = item.status === 'scheduled' ? '#8fd3aa' : 'var(--muted)';
        card.append(heading, details, owner, status);
        if (item.description) {
          const description = make('p', item.description);
          description.style.cssText = 'font-size:12px;color:var(--muted);white-space:pre-wrap';
          card.append(description);
        }
        if (item.status === 'scheduled') {
          const actions = make('div');
          actions.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
          [['completed','Tandai selesai'],['cancelled','Batalkan']].forEach(([statusValue,label]) => {
            const button = make('button', label);
            button.type = 'button';
            button.className = 'hero-cta';
            button.style.cssText = 'padding:7px 10px;font-size:11px';
            button.addEventListener('click', async () => {
              button.disabled = true;
              try { await api('/training/schedules/' + item.id, { method:'PATCH', body:JSON.stringify({status:statusValue}) }); await loadSchedules(); }
              catch (error) { message('training-form-message', error.message, true); button.disabled = false; }
            });
            actions.append(button);
          });
          card.append(actions);
        }
        list.append(card);
      });
    } catch (error) {
      list.replaceChildren(make('p', error.message));
    }
  };

  const loadPreferences = async () => {
    try {
      const prefs = await api('/training/reminder-preferences');
      $('reminder-enabled').checked = !!prefs.enabled;
      $('reminder-1440').checked = !!prefs.remind_1440;
      $('reminder-60').checked = !!prefs.remind_60;
      $('reminder-15').checked = !!prefs.remind_15;
      $('reminder-0').checked = !!prefs.remind_0;
    } catch (error) { message('reminder-message', error.message, true); }
  };

  const loadNotifications = async () => {
    try {
      const rows = await api('/notifications');
      const target = $('training-notifications');
      target.replaceChildren();
      if (!rows.length) { target.append(make('p', 'Belum ada notifikasi.', 'muted')); return; }
      const unreadCount = rows.filter(item => !item.read_at).length;
      const unreadLabel = $('training-notification-count');
      if (unreadLabel) unreadLabel.textContent = unreadCount + ' belum dibaca';
      rows.forEach(item => {
        const card = make('div');
        card.style.cssText = 'padding:11px 13px;border:1px solid var(--line);background:#17171d;display:flex;justify-content:space-between;align-items:flex-start;gap:12px';
        const copy = make('div');
        copy.append(make('strong', item.title), make('p', item.message));
        copy.lastChild.style.cssText = 'font-size:12px;color:var(--muted);margin-top:4px';
        if (typeof item.action_url === 'string' && item.action_url.startsWith('/') && !item.action_url.startsWith('//')) {
          const action = make('a', 'Lihat jadwal latihan');
          action.href = item.action_url;
          action.style.cssText = 'display:inline-block;margin-top:7px;font-size:12px;color:var(--accent,#f0c45c);text-decoration:underline';
          copy.append(action);
        }
        const date = make('small', new Date(item.created_at.replace(' ', 'T') + (item.created_at.endsWith('Z') ? '' : 'Z')).toLocaleString('id-ID'));
        date.style.color = 'var(--muted)';
        copy.append(date);
        card.append(copy);
        if (!item.read_at) {
          const read = make('button', 'Tandai dibaca');
          read.type = 'button'; read.className = 'hero-cta'; read.style.cssText = 'padding:6px 8px;font-size:10px;white-space:nowrap';
          read.addEventListener('click', async () => {
            read.disabled = true;
            try { await api('/notifications/' + item.id + '/read', { method:'POST' }); await loadNotifications(); }
            catch (error) { read.disabled = false; }
          });
          card.append(read);
        }
        target.append(card);
      });
    } catch (error) { $('training-notifications').replaceChildren(make('p', error.message)); }
  };

  if (canUseSchedules) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = $('training-submit');
      button.disabled = true;
      message('training-form-message', 'Menyimpan jadwal...');
      try {
        const localDate = $('training-time').value;
        if (!localDate) throw new Error('Tanggal dan waktu wajib diisi.');
        const payload = {
          schedule_type: isManager ? 'manager_assigned' : 'self_training',
          player_id: isManager ? Number($('training-target').value) : undefined,
          title: $('training-title').value.trim(),
          training_type: $('training-type').value,
          description: $('training-description').value.trim(),
          scheduled_at_utc: new Date(localDate).toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta',
          duration_minutes: Number($('training-duration').value)
        };
        await api('/training/schedules', { method:'POST', body:JSON.stringify(payload) });
        form.reset();
        $('training-duration').value = '60';
        message('training-form-message', 'Jadwal berhasil disimpan.');
        await loadSchedules();
      } catch (error) { message('training-form-message', error.message, true); }
      finally { button.disabled = false; }
    });
  }

  $('reminder-save').addEventListener('click', async () => {
    const button = $('reminder-save');
    button.disabled = true;
    try {
      await api('/training/reminder-preferences', { method:'PUT', body:JSON.stringify({
        enabled:$('reminder-enabled').checked ? 1 : 0,
        remind_1440:$('reminder-1440').checked ? 1 : 0,
        remind_60:$('reminder-60').checked ? 1 : 0,
        remind_15:$('reminder-15').checked ? 1 : 0,
        remind_0:$('reminder-0').checked ? 1 : 0
      })});
      message('reminder-message', 'Preferensi pengingat tersimpan.');
    } catch (error) { message('reminder-message', error.message, true); }
    finally { button.disabled = false; }
  });

  const loadWhatsappStatus = async () => {
    try {
      const status = await api('/me/whatsapp');
      $('whatsapp-status').textContent = status.verified && status.opted_in
        ? 'Aktif dan terverifikasi: ' + status.phone_masked
        : status.verified ? 'Nomor terverifikasi, pengingat sedang nonaktif.' : 'Belum terhubung. Verifikasi nomor untuk mengaktifkan pengingat.';
    } catch (error) { message('whatsapp-status', error.message, true); }
  };

  $('whatsapp-send-code').addEventListener('click', async () => {
    const button = $('whatsapp-send-code');
    button.disabled = true;
    try {
      const phone = $('whatsapp-phone').value.trim();
      await api('/me/whatsapp/verification', { method:'POST', body:JSON.stringify({
        phone_e164:phone,
        consent:$('whatsapp-consent').checked
      })});
      message('whatsapp-message', 'Kode OTP dikirim. Periksa WhatsApp dan masukkan kode dalam 5 menit.');
    } catch (error) { message('whatsapp-message', error.message, true); }
    finally { button.disabled = false; }
  });

  $('whatsapp-verify').addEventListener('click', async () => {
    const button = $('whatsapp-verify');
    button.disabled = true;
    try {
      await api('/me/whatsapp/verify', { method:'POST', body:JSON.stringify({ code:$('whatsapp-code').value.trim() })});
      message('whatsapp-message', 'Nomor berhasil diverifikasi. Pengingat WhatsApp aktif.');
      $('whatsapp-code').value = '';
      await loadWhatsappStatus();
    } catch (error) { message('whatsapp-message', error.message, true); }
    finally { button.disabled = false; }
  });

  $('whatsapp-optout').addEventListener('click', async () => {
    const button = $('whatsapp-optout');
    button.disabled = true;
    try {
      await api('/me/whatsapp/opt-out', { method:'POST', body:JSON.stringify({})});
      message('whatsapp-message', 'Pengingat WhatsApp dinonaktifkan.');
      await loadWhatsappStatus();
    } catch (error) { message('whatsapp-message', error.message, true); }
    finally { button.disabled = false; }
  });

  $('training-notification-refresh')?.addEventListener('click', async () => {
    const button = $('training-notification-refresh');
    button.disabled = true;
    try { await loadNotifications(); }
    finally { button.disabled = false; }
  });

  await Promise.all([loadSchedules(), loadPreferences(), loadNotifications(), loadWhatsappStatus()]);
};
