// Attendance-only page bootstrap. The reusable attendance helpers live in member-attendance.js.
window.initMemberAttendancePage = async function(authHeaders) {
  const $ = id => document.getElementById(id);
  let attendanceRowsCache = [];

  if ($('attendance-date')) $('attendance-date').textContent = attendanceTodayDate();

  if ($('btn-hadir') && window.SamuraiStrike) {
    await window.SamuraiStrike.hubungkan({
      muat: async () => {
        attendanceRowsCache = await fetchAttendanceRows(authHeaders);
        const todayRow = attendanceStatusToday(attendanceRowsCache);
        return {
          strike: attendanceStreak(attendanceRowsCache),
          sudahAbsen: !!todayRow,
          statusHariIni: todayRow?.status || ''
        };
      },
      absen: async () => {
        const date = attendanceTodayDate();
        const res = await fetch(API_BASE + '/attendance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ session_date: date, status: 'hadir' })
        });
        const data = await res.json();
        if (!res.ok) {
          if (res.status === 409 && data.existing_status) {
            const currentRows = await fetchAttendanceRows(authHeaders).catch(() => null);
            if (currentRows) {
              attendanceRowsCache = currentRows;
              const currentStatus = attendanceStatusToday(currentRows)?.status || data.existing_status;
              updateAttendanceStrike(currentRows, false);
              renderAttendanceCalendar(currentRows);
              setAttendanceActionState(currentStatus);
              window.SamuraiStrike.atur({
                strike: attendanceStreak(currentRows), sudahAbsen: true, statusHariIni: currentStatus
              });
            } else setAttendanceActionState(data.existing_status);
          }
          const error = new Error(data.error || 'Gagal absen');
          error.status = res.status;
          throw error;
        }

        showMsg($('attendance-msg'), 'Absen tercatat: HADIR', 'success');
        setAttendanceActionState('hadir');
        attendanceRowsCache = [
          { session_date: date, status: 'hadir' },
          ...attendanceRowsCache.filter(row => String(row.session_date).slice(0, 10) !== date)
        ];
        const strike = attendanceStreak(attendanceRowsCache);
        updateAttendanceStrike(attendanceRowsCache, false);
        renderAttendanceCalendar(attendanceRowsCache);
        loadAttendanceHistory(authHeaders, false);
        return { strike };
      }
    });
  } else if ($('btn-hadir')) {
    $('btn-hadir').addEventListener('click', () => submitAttendance('hadir', attendanceTodayDate(), authHeaders));
  }

  if ($('btn-izin')) {
    $('btn-izin').addEventListener('click', () => submitAttendance('izin', attendanceTodayDate(), authHeaders));
  }

  if ($('attendance-calendar')) {
    if (window.SamuraiStrike) {
      updateAttendanceStrike(attendanceRowsCache, false);
      renderAttendanceCalendar(attendanceRowsCache);
    } else {
      await loadAttendanceHistory(authHeaders, true);
    }
  }
};
