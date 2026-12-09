-- Private avatar objects live under source-files/user-avatars/{auth.uid()}/avatar.
-- Keep the pre-existing shared file policies away from the avatar namespace.
drop policy if exists "scl_private_files_read" on storage.objects;
create policy "scl_private_files_read" on storage.objects for select to authenticated
  using (bucket_id in ('source-files', 'contestation-exports') and auth.uid() is not null
    and not (bucket_id = 'source-files' and name like 'user-avatars/%'));

drop policy if exists "scl_private_files_upload" on storage.objects;
create policy "scl_private_files_upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('source-files', 'contestation-exports') and auth.uid() is not null
    and not (bucket_id = 'source-files' and name like 'user-avatars/%'));

drop policy if exists "scl_private_files_update" on storage.objects;
create policy "scl_private_files_update" on storage.objects for update to authenticated
  using (bucket_id in ('source-files', 'contestation-exports') and auth.uid() is not null
    and not (bucket_id = 'source-files' and name like 'user-avatars/%'))
  with check (bucket_id in ('source-files', 'contestation-exports') and auth.uid() is not null
    and not (bucket_id = 'source-files' and name like 'user-avatars/%'));

drop policy if exists "scl_private_files_delete" on storage.objects;
create policy "scl_private_files_delete" on storage.objects for delete to authenticated
  using (bucket_id in ('source-files', 'contestation-exports') and auth.uid() is not null
    and not (bucket_id = 'source-files' and name like 'user-avatars/%'));

-- Access to each avatar image is limited to its owner; signed URLs are created by that user.
drop policy if exists user_avatar_select_own on storage.objects;
create policy user_avatar_select_own on storage.objects for select to authenticated
  using (bucket_id = 'source-files' and name = ('user-avatars/' || auth.uid()::text || '/avatar'));

drop policy if exists user_avatar_insert_own on storage.objects;
create policy user_avatar_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'source-files' and name = ('user-avatars/' || auth.uid()::text || '/avatar'));

drop policy if exists user_avatar_update_own on storage.objects;
create policy user_avatar_update_own on storage.objects for update to authenticated
  using (bucket_id = 'source-files' and name = ('user-avatars/' || auth.uid()::text || '/avatar'))
  with check (bucket_id = 'source-files' and name = ('user-avatars/' || auth.uid()::text || '/avatar'));
