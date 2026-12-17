<?php

namespace App\Exceptions\JobPost;

class ClosingDatePassedException extends JobPostException
{
    public function __construct()
    {
        parent::__construct(__('The closing date has passed. Edit the job post to set a new one, then reopen it.'), 'closing_date');
    }
}
