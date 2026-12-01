import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { action, email, passcode, newPassword } = await req.json();

    const expectedPasscode = Deno.env.get('RESET_PASSCODE') || '2626';
    if (!passcode || String(passcode).trim() !== expectedPasscode) {
      return jsonResponse({ error: 'Passcode không đúng!' }, 403);
    }

    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return jsonResponse({ error: 'Vui lòng nhập địa chỉ Email hợp lệ.' }, 400);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Thiếu cấu hình server Supabase.' }, 500);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Find user by email (paginated lookup)
    let matchedUser: { id: string; email?: string } | null = null;
    let page = 1;
    while (page <= 10) {
      const { data, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage: 100,
      });
      if (listErr) {
        return jsonResponse({ error: listErr.message }, 500);
      }
      const found = data.users.find((u) => (u.email || '').toLowerCase() === cleanEmail);
      if (found) {
        matchedUser = found;
        break;
      }
      if (data.users.length < 100) break;
      page += 1;
    }

    if (!matchedUser) {
      return jsonResponse({ error: 'Không tìm thấy tài khoản nào với Email này.' }, 404);
    }

    if (action === 'verify') {
      return jsonResponse({ ok: true, message: 'Passcode hợp lệ.' });
    }

    const pwd = String(newPassword || '');
    if (pwd.length < 6) {
      return jsonResponse({ error: 'Mật khẩu mới cần có ít nhất 6 ký tự.' }, 400);
    }

    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(matchedUser.id, {
      password: pwd,
    });

    if (updateErr) {
      return jsonResponse({ error: updateErr.message }, 500);
    }

    return jsonResponse({ ok: true, message: 'Đổi mật khẩu thành công!' });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Yêu cầu không hợp lệ.' },
      400
    );
  }
});
