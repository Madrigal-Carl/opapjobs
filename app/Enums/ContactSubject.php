<?php

namespace App\Enums;

enum ContactSubject: string
{
    case Application = 'application';
    case Listing = 'listing';
    case Account = 'account';
    case SiteIssue = 'site_issue';
    case Other = 'other';

    /** The name shown to people, e.g. "An agency or employer listing". */
    public function label(): string
    {
        return match ($this) {
            self::Application => __('An application I sent'),
            self::Listing => __('An agency or employer listing'),
            self::Account => __('My account or my resume'),
            self::SiteIssue => __('Something looks wrong on this site'),
            self::Other => __('Something else'),
        };
    }
}
