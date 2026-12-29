/** One block of a written page: a heading, then paragraphs, then an optional list. */
export type ArticleSection = {
    heading: string;
    paragraphs?: string[];
    list?: string[];
};

/**
 * The text of each guide and legal page. Titles are in `App\Support\SiteArticles`
 * under the same keys. After changing `privacy` or `terms`, update
 * `App\Support\LegalDocuments::VERSION`.
 */
export const ARTICLES: Record<string, ArticleSection[]> = {
    'spot-a-real-job-offer': [
        {
            heading: '1. Check the agency’s licence',
            paragraphs: [
                'Every recruitment agency needs a licence from the Department of Migrant Workers (DMW). Copy the licence number from the job post and look the agency up on dmw.gov.ph. The name and number should match, and the licence should be valid today.',
            ],
        },
        {
            heading: '2. Check the job order',
            paragraphs: [
                'A real opening usually has an approved job order. Ask the agency for its number and check it with the DMW. A manpooling post is different: the agency is collecting applicants before a job is final, so nobody can promise you a start date.',
            ],
        },
        {
            heading: '3. Don’t pay early',
            paragraphs: [
                'Applying is free on this site. Walk away from anyone who asks for a “reservation”, “slot” or “processing” payment before you sign a contract.',
            ],
        },
        {
            heading: '4. Meet at the registered office',
            paragraphs: [
                'Deal with the agency at the address on its licence. Be careful with interviews in cafés or hotels, and with recruiters who only use a personal chat account.',
            ],
        },
        {
            heading: '5. Read the contract before you sign',
            paragraphs: ['It should clearly say:'],
            list: [
                'the employer’s name and the country',
                'your job title and monthly basic salary',
                'working hours, days off and overtime pay',
                'who pays for your flight, housing, food and insurance',
                'how long the contract lasts',
            ],
        },
        {
            heading: 'Does something look wrong?',
            paragraphs: [
                'Use “Report this job” on the job page and OPAP will check it. For illegal recruitment, call the DMW hotline 1348. Keep your chats, receipts and the recruiter’s details.',
            ],
        },
    ],
    'placement-fees-and-your-rights': [
        {
            heading: 'What an agency may charge',
            paragraphs: [
                'For many landbased jobs, the placement fee can be no more than one month’s basic salary, as written in your DMW-approved contract.',
                'You pay it only after you sign that contract, and you must get an official receipt.',
            ],
        },
        {
            heading: 'When you should pay no placement fee',
            list: [
                'You are hired as a domestic worker.',
                'The country you are going to doesn’t allow agencies to charge workers.',
            ],
            paragraphs: [
                'The rules differ by country and by job, and they are different for seafarers. Ask the DMW about yours before you pay anything.',
            ],
        },
        {
            heading: 'Other costs',
            paragraphs: [
                'You may need to pay for your own papers, such as your passport and NBI clearance. Ask the agency for a written list of every cost and who pays it.',
            ],
        },
        {
            heading: 'Your rights',
            list: [
                'Get a copy of your signed contract before you leave.',
                'Get a receipt for every payment.',
                'Keep your own passport.',
                'Refuse a new contract abroad with lower pay or worse terms.',
                'Report an agency without losing your right to apply elsewhere.',
            ],
        },
        {
            heading: 'Where to get help',
            paragraphs: [
                'Call the DMW hotline 1348, or visit dmw.gov.ph for the nearest office. Abroad, go to the Migrant Workers Office or the Philippine embassy or consulate.',
                'This guide is general information, not legal advice. Rules change, so check with the DMW.',
            ],
        },
    ],
    'first-30-days-abroad': [
        {
            heading: 'Before you fly',
            list: [
                'Keep photos of your passport, visa, contract and insurance on your phone, and send a copy to someone at home.',
                'Save the numbers of your agency, your employer and the nearest Philippine embassy.',
                'Bring enough cash for your first two weeks.',
            ],
        },
        {
            heading: 'Week 1: settle in',
            list: [
                'Tell your family and your agency that you arrived.',
                'Check that your job, pay and housing match your contract.',
                'Keep your passport with you. Your employer shouldn’t hold it.',
                'Learn the emergency number of the country you are in.',
            ],
        },
        {
            heading: 'Week 2: papers and money',
            list: [
                'Ask your employer about your residence or work card.',
                'Open a bank account if you can, so your pay is on record.',
                'Compare remittance fees and exchange rates before you send money.',
            ],
        },
        {
            heading: 'Weeks 3 and 4: your first pay',
            list: [
                'Compare your payslip with your contract. Ask about any deduction you don’t understand.',
                'Write down your hours and overtime.',
                'Set a regular day to call home.',
            ],
        },
        {
            heading: 'If something goes wrong',
            paragraphs: [
                'Tell your agency in writing and keep a copy. If you feel unsafe, go to the Migrant Workers Office or the Philippine embassy. Your family can call the DMW hotline 1348 in the Philippines.',
            ],
        },
    ],
    privacy: [
        {
            heading: 'What we keep',
            list: [
                'Your account: name, email and an encoded password we can’t read.',
                'Your profile: photo, phone, location, work history, education, licences, skills, resumé, cover letter, when you can start and the work you want.',
                'Your applications: the resumé, letter, documents and answers you sent, their stage and any interviews.',
                'Messages you send us and reviews you write.',
                'Security records: when an account signs in or someone tries a wrong password, who opened an applicant’s profile or files, and important changes, with the internet (IP) address used.',
            ],
        },
        {
            heading: 'Why we use it',
            paragraphs: [
                'To run your account, send your applications, show your profile to agencies unless you turn that off, email you about your applications and matching jobs, and keep the site safe. We don’t sell your data.',
            ],
        },
        {
            heading: 'Who can see it',
            list: [
                'Agencies on this site can see your profile while “Visible to agencies” is on. You can turn it off on your profile.',
                'An agency you apply to sees your profile and everything in that application. It can download its own list of applications.',
                'OPAP staff can see records when they need to run the site or help you.',
                'Companies that host the site and send its email handle data for us.',
                'The public sees a review you write, but not your full name.',
            ],
        },
        {
            heading: 'How long we keep it',
            paragraphs: [
                'We keep your data while you have an account. When you delete your account, we withdraw your open applications and erase your profile, files, letters and answers.',
                'We keep a record that someone applied to a job and how far they got, without your name. Reviews stay without your name, and messages you sent us stay without your name or email. Agency and OPAP notifications may still show your name for up to 90 days. Our security log keeps the internet (IP) address used, linked to an account number but not to your name. We delete the record of sign-ins and opened profiles after 12 months, and keep the record of changes. Copies in backups go when those backups expire.',
                'We delete messages 24 months after they are resolved. A file you remove from your profile stays with the applications you sent it with. We delete it 24 months after you removed it, once those applications have ended.',
                'An agency that already saved your resumé or details outside this site is responsible for them. Ask that agency to delete them.',
            ],
        },
        {
            heading: 'Your rights',
            paragraphs: [
                'Under the Data Privacy Act of 2012 you can see, correct, download, delete or object to how we use your data. Correct it on your profile. Download or delete it in Settings, then Profile. For anything else, contact us.',
                'You can also complain to the National Privacy Commission at privacy.gov.ph.',
            ],
        },
        {
            heading: 'Cookies',
            paragraphs: [
                'We use only the cookies needed to sign you in and keep the site working. An unfinished application is saved in your own browser until you send it. We have no advertising cookies.',
            ],
        },
    ],
    terms: [
        {
            heading: 'What this site does',
            paragraphs: [
                'OPAP Jobs Abroad lists jobs posted by recruitment agencies and sends them your applications. We are not your employer or your recruitment agency, and we can’t promise you a job.',
            ],
        },
        {
            heading: 'If you are looking for work',
            list: [
                'Use your own name and true details.',
                'Upload only documents that belong to you.',
                'Keep your password to yourself.',
                'Check the agency and the contract yourself before you pay or sign anything.',
            ],
        },
        {
            heading: 'It is free for applicants',
            paragraphs: [
                'We never charge you to browse, save or apply. If someone asks for money in our name, don’t pay. Report it to us.',
            ],
        },
        {
            heading: 'If you are an agency',
            list: [
                'Keep a valid DMW licence and post only real openings.',
                'Follow Philippine law on fees, contracts and recruitment.',
                'Use applicants’ data only to consider them for work, and protect it.',
            ],
        },
        {
            heading: 'Licence checks',
            paragraphs: [
                'A “DMW verified” badge means OPAP checked the agency’s licence. It doesn’t guarantee a job, an employer or how an agency behaves. An agency without the badge hasn’t been checked, or its licence has expired.',
            ],
        },
        {
            heading: 'What we may remove',
            paragraphs: [
                'We may remove a post or suspend an account that is false, unsafe or against the law or these terms. Contact us if you think we made a mistake.',
            ],
        },
        {
            heading: 'Changes and law',
            paragraphs: [
                'When these terms change, we update the date on this page. Philippine law applies.',
            ],
        },
    ],
    accessibility: [
        {
            heading: 'What we aim for',
            paragraphs: [
                'Everyone should be able to find and apply for work here. We aim to follow the Web Content Accessibility Guidelines (WCAG) 2.2, level AA.',
            ],
        },
        {
            heading: 'What helps today',
            list: [
                'Large text and buttons, which also work when you zoom in.',
                'Pages you can use with a keyboard.',
                'Labels for screen readers.',
                'Less movement when your device asks for it.',
            ],
        },
        {
            heading: 'Known limits',
            paragraphs: [
                'Files that agencies or applicants upload may not work with a screen reader. The site hasn’t had an outside accessibility review yet.',
            ],
        },
        {
            heading: 'Tell us about a problem',
            paragraphs: [
                'Contact us with the page and what happened. If you can’t finish an application because of it, say so and we will help.',
            ],
        },
    ],
};
