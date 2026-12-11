/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Container, Paper, ThemeIcon, Title, Text, Button, Group } from '@mantine/core';
import { IconCompass, IconHome, IconLogin } from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type INotFoundStyle } from '../../../../shared';
import { ROUTES } from '../../../../config/routes.config';
import { stripHtmlTags } from '../../../../utils/html-sanitizer.utils';
import { withRedirectTo } from '../../../../utils/login-redirect.utils';
import { useSystemText } from '../../../../hooks/useSystemText';


interface INotFoundStyleProps {
    style: Partial<INotFoundStyle>;
    styleProps: Record<string, string>;
    cssClass: string;
    /**
     * The 404 route is served outside the CMS, so it cannot rely on the user
     * session being in React Query. The Server Component reads the auth cookie
     * and hands a plain boolean down to toggle the "Sign in" call to action.
     */
    isAuthenticated?: boolean;
}

const NotFoundStyle: React.FC<INotFoundStyleProps> = ({ style, styleProps, cssClass, isAuthenticated = false }) => {
    const t = useSystemText();
    const title = style.title?.content || t('web.not_found_style.title');
    const message = style.message?.content || t('web.not_found_style.message');
    const buttonLabel = stripHtmlTags(style.button_label?.content || t('web.not_found_style.button_label'));
    const loginLabel = stripHtmlTags(style.login_label?.content || t('web.not_found_style.login_label'));
    const color = style.color?.content || 'gray';
    const radius = style.radius?.content || 'md';
    const shadow = style.web_shadow?.content || undefined;
    const buttonVariant = style.variant?.content || (isAuthenticated ? 'filled' : 'light');
    const showIcon = style.show_icon?.content !== '0';
    const pathname = usePathname();
    // Return the guest to the page they opened once they sign in.
    const loginHref = pathname ? withRedirectTo(ROUTES.LOGIN, pathname) : ROUTES.LOGIN;

    return (
        <Container size="sm" py="xl">
            <Paper withBorder radius={radius} shadow={shadow} px="xl" py="xl" {...styleProps} className={`max-w-xl mx-auto my-16 ${cssClass}`}>
                {showIcon && (
                    <div className="flex justify-center mb-4">
                        <ThemeIcon variant="light" color={color} size={64} radius="xl">
                            <IconCompass size={32} />
                        </ThemeIcon>
                    </div>
                )}
                <Title order={2} ta="center" mb="sm">{title}</Title>
                <Text ta="center" c="dimmed" mb="xl">{message}</Text>
                <Group justify="center">
                    <Button
                        component={Link}
                        href={ROUTES.HOME}
                        size="md"
                        variant={buttonVariant}
                        color={color}
                        leftSection={<IconHome size={16} />}
                    >
                        {buttonLabel}
                    </Button>
                    {!isAuthenticated && (
                        <Button
                            component={Link}
                            href={loginHref}
                            size="md"
                            color={color}
                            leftSection={<IconLogin size={16} />}
                        >
                            {loginLabel}
                        </Button>
                    )}
                </Group>
            </Paper>
        </Container>
    );
};

export default NotFoundStyle;
