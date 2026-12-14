import { configured, finishAuth, redirect } from '../../lib/whoop.js';
export default { async fetch(req) { if (!configured()) return redirect('/?whoop=notconfigured#whoop'); return finishAuth(req) } };
