<?php

namespace App\Support;

final class BundleSocialBilling
{
    /** Official bundle.social list prices and limits from https://bundle.social/pricing (fetched 2026-12-19). */
    public static function officialCatalog(): array
    {
        return [
            'free' => [
                'price_usd' => 0,
                'posts' => 20,
                'comments' => 50,
                'teams' => 3,
                'dms' => false,
                'analytics' => false,
                'automations' => false,
                'trial_days' => 0,
            ],
            'pro' => [
                'price_usd' => 100,
                'posts' => 10000,
                'comments' => 5000,
                'teams' => null,
                'dms' => true,
                'analytics' => true,
                'automations' => true,
                'trial_days' => 14,
            ],
            'business' => [
                'price_usd' => 400,
                'posts' => 100000,
                'comments' => 50000,
                'teams' => null,
                'dms' => true,
                'analytics' => true,
                'automations' => true,
                'trial_days' => 0,
            ],
            'enterprise' => [
                'price_usd' => null,
                'posts' => null,
                'comments' => null,
                'teams' => null,
                'dms' => true,
                'analytics' => true,
                'automations' => true,
                'trial_days' => 0,
            ],
        ];
    }

    public static function confirmedPlan(object|array $org): ?string
    {
        $row = (array) $org;
        if (($row['connection_status'] ?? '') !== 'connected') {
            return null;
        }
        $plan = strtolower((string) ($row['provider_plan'] ?? ''));

        return in_array($plan, ['free', 'pro', 'business', 'enterprise'], true) ? $plan : null;
    }

    public static function trialActive(object|array $org): bool
    {
        $row = (array) $org;
        if (strtolower((string) ($row['subscription_status'] ?? '')) !== 'trialing') {
            return false;
        }
        $end = trim((string) ($row['trial_ends_at'] ?? ''));
        if ($end === '') {
            return self::confirmedPlan($org) === 'pro';
        }

        return strtotime($end) > time();
    }

    public static function trialRemainingDays(object|array $org): ?int
    {
        if (! self::trialActive($org)) {
            return null;
        }
        $end = trim((string) (((array) $org)['trial_ends_at'] ?? ''));
        if ($end === '') {
            return null;
        }

        return max(0, (int) ceil((strtotime($end) - time()) / 86400));
    }

    public static function planState(object|array $org, ?object $team = null): string
    {
        if ($team && strtolower((string) ($team->access_status ?? 'active')) === 'suspended') {
            return 'suspended';
        }
        $row = (array) $org;
        $sub = strtolower((string) ($row['subscription_status'] ?? ''));
        if (in_array($sub, ['canceled', 'cancelled'], true)) {
            return 'cancelled';
        }
        if (in_array($sub, ['expired', 'incomplete_expired', 'unpaid'], true)) {
            return 'expired';
        }
        if (self::trialActive($org)) {
            return 'trial';
        }
        $end = trim((string) ($row['trial_ends_at'] ?? ''));
        if ($sub === 'trialing' && $end !== '' && strtotime($end) <= time()) {
            return 'expired';
        }
        $plan = self::confirmedPlan($org);
        if (in_array($plan, ['pro', 'business', 'enterprise'], true)) {
            return 'paid';
        }
        if ($plan === null && ($row['connection_status'] ?? '') !== 'connected') {
            return 'unconfirmed';
        }

        return 'free';
    }

    public static function entitlements(object|array $org): ?array
    {
        $plan = self::confirmedPlan($org);
        if (! $plan) {
            return null;
        }
        $limits = self::officialCatalog()[$plan];
        $row = (array) $org;
        if (isset($row['max_monthly_posts']) && $row['max_monthly_posts'] !== null && $row['max_monthly_posts'] !== '') {
            $limits['posts'] = (int) $row['max_monthly_posts'];
        }
        if (isset($row['max_monthly_comments']) && $row['max_monthly_comments'] !== null && $row['max_monthly_comments'] !== '') {
            $limits['comments'] = (int) $row['max_monthly_comments'];
        }
        if (self::trialActive($org)) {
            $limits = self::officialCatalog()['pro'];
        }
        $limits['plan'] = self::trialActive($org) ? 'pro' : $plan;

        return $limits;
    }

    public static function analyticsAllowed(object|array $org): bool
    {
        $limits = self::entitlements($org);

        return (bool) ($limits['analytics'] ?? false);
    }

    public static function messagingAllowed(object|array $org): bool
    {
        $limits = self::entitlements($org);

        return (bool) ($limits['dms'] ?? false);
    }

    public static function providerCostUsd(object|array $org): ?float
    {
        $row = (array) $org;
        if (isset($row['provider_cost_usd']) && $row['provider_cost_usd'] !== null && $row['provider_cost_usd'] !== '') {
            return (float) $row['provider_cost_usd'];
        }
        $plan = self::confirmedPlan($org);
        if (! $plan) {
            return null;
        }
        $price = self::officialCatalog()[$plan]['price_usd'];

        return $price === null ? null : (float) $price;
    }
}
