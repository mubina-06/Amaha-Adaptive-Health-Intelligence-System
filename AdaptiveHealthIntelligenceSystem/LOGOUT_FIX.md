# Logout Button Fix

## Issue
The logout button was showing but clicking it did nothing because the logout confirmation modal HTML was missing from `index.html`.

## Fix Applied

### What was added:
Added the logout modal HTML before the closing `</body>` tag in `frontend/index.html`:

```html
<!-- LOGOUT MODAL -->
<div id="logoutModal" class="modal-overlay">
  <div class="dk-modal">
    <div class="modal-header">
      <h3>Confirm Logout</h3>
      <button class="modal-close" onclick="closeModal('logoutModal')">✕</button>
    </div>
    <div class="modal-body">
      <p>Are you sure you want to sign out? You'll need to log back in to access the system.</p>
    </div>
    <div class="modal-footer">
      <button class="btn-ghost-sm" onclick="closeModal('logoutModal')">Cancel</button>
      <button class="btn-primary" onclick="doLogout()" style="background:#ef4444">Sign Out</button>
    </div>
  </div>
</div>
```

### How it works:
1. Click "Logout" button in sidebar
2. `confirmLogout()` function calls `openModal('logoutModal')`
3. Modal appears with confirmation message
4. Click "Sign Out" → `doLogout()` function:
   - Clears localStorage
   - Resets user state
   - Hides app layout
   - Shows auth page
   - Shows "logged out" message
5. Click "Cancel" → modal closes, stays logged in

## Test it:
1. Refresh the page: http://localhost:8000/static/index.html
2. Click the "Logout" button in the sidebar (bottom)
3. Confirmation modal should appear
4. Click "Sign Out" to logout or "Cancel" to stay

## Files Changed:
- `frontend/index.html` - Added logout modal HTML

✅ **Status**: Fixed and ready to use
