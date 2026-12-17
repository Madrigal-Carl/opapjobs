<?php

namespace App\Exceptions\Account;

class AgencyAdminProtectedException extends AccountException
{
    public function __construct()
    {
        parent::__construct('This is the agency’s only admin. Choose another admin first.');
    }
}
