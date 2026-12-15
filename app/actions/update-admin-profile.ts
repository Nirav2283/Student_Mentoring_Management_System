'use server'

import { prisma } from '@/app/lib/prisma';
import { getSessionUser } from '@/app/lib/auth';
import { RoleIds } from '@/app/lib/schemaCodes';
import { revalidatePath } from 'next/cache';
import { AdminProfileSchema } from '@/app/lib/validation';

export type State = {
    errors?: {
        name?: string[];
        email?: string[];
        _form?: string[];
    };
    message: string;
    success: boolean;
};

export async function updateAdminProfile(prevState: State, formData: FormData) {
    const validatedFields = AdminProfileSchema.safeParse({
        name: formData.get('name'),
        email: formData.get('email'),
    });

    if (!validatedFields.success) {
        return {
            errors: validatedFields.error.flatten().fieldErrors,
            message: 'Validation failed. Please check the highlighted fields.',
            success: false
        };
    }

    const { name, email } = validatedFields.data;
    const user = await getSessionUser();

    if (!user || user.Role !== 'ADMIN') {
        return {
            message: 'Unauthorized.',
            success: false
        };
    }

    try {
        await prisma.users.updateMany({
            where: {
                UserID: user.UserID,
                CollegeID: user.CollegeID,
                RoleID: RoleIds.ADMIN,
            },
            data: {
                Name: name,
                Email: email,
            },
        });

        revalidatePath('/admin/settings');
        revalidatePath('/admin/dashboard'); // In case name is shown there
        return {
            message: 'Profile updated successfully.',
            success: true
        };
    } catch (error) {
        console.error('Database Error:', error);
        return {
            message: 'Database Error: Failed to Update Profile.',
            success: false
        };
    }
}
