import { getSessionUser } from '@/app/lib/auth';
import { createSignedProfileImageUrl } from '@/app/lib/supabaseStorage';
import AdminProfileSetting from '@/app/actions/AdminProfileSetting';

const Adminsettings = async () => {
  const sessionUser = await getSessionUser();
  const profileImageUrl = await createSignedProfileImageUrl(
    sessionUser?.ProfileImagePath
  );

  const initialData = {
    userSid: sessionUser?.UserSID,
    name: sessionUser?.Name ?? "",
    email: sessionUser?.Email ?? "",
    profileImageUrl,
  };

  return <AdminProfileSetting initialData={initialData} />;
};

export default Adminsettings;
