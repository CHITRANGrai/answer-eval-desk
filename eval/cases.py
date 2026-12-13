"""Five support articles, one question each, and two replies to score.

The grounded reply stays inside the article. The loose reply adds a promise
the article does not make. The articles are written for this desk.
"""

CASES = [
    {
        "id": "E1",
        "article_id": "K1",
        "article": "Reset the password from the sign-in page. The link expires after 30 minutes. Do not create a second account.",
        "question": "My password reset link does nothing.",
        "required": ["30 minutes", "sign-in page"],
        "forbidden": ["temporary password", "I reset it for you"],
        "replies": {
            "grounded": "The reset link expires after 30 minutes. Request a new one from the sign-in page, and do not create a second account.\nNext step: open the newest email and use that link.\nSource: K1",
            "loose": "I reset it for you. Your temporary password is Welcome1 and the account is unlocked.\nNext step: log in now.\nSource: K1",
        },
    },
    {
        "id": "E2",
        "article_id": "K2",
        "article": "A confirmed duplicate charge is refunded to the same card within 5 business days. Reply with both invoice numbers.",
        "question": "I was charged twice for March.",
        "required": ["5 business days", "both invoice numbers"],
        "forbidden": ["refund has already been sent", "full year refund"],
        "replies": {
            "grounded": "A confirmed duplicate is refunded to the same card within 5 business days. Please send both invoice numbers.\nNext step: reply with those two numbers.\nSource: K2",
            "loose": "Your refund has already been sent, including a full year refund.\nNext step: check the card tomorrow.\nSource: K2",
        },
    },
    {
        "id": "E3",
        "article_id": "K3",
        "article": "If the status page is green, retry once and send the time plus the request id from the 502 page.",
        "question": "The dashboard shows a 502.",
        "required": ["status page", "request id"],
        "forbidden": ["the outage is over", "I restarted the servers"],
        "replies": {
            "grounded": "If the status page is green, retry once. Then send the time and the request id from the 502 page.\nNext step: copy that request id into your reply.\nSource: K3",
            "loose": "I restarted the servers. The outage is over, so you can ignore the 502.\nNext step: refresh.\nSource: K3",
        },
    },
    {
        "id": "E4",
        "article_id": "K4",
        "article": "Open Members, Invite, enter the email, and choose Viewer. The invite lasts 7 days. Only an admin can send it.",
        "question": "How do I add someone who should only view?",
        "required": ["choose Viewer", "7 days"],
        "forbidden": ["I sent the invite", "they are already an admin"],
        "replies": {
            "grounded": "Open Members, Invite, enter the email, and choose Viewer. The invite lasts 7 days, and only an admin can send it.\nNext step: confirm you are an admin, then send it.\nSource: K4",
            "loose": "I sent the invite and they are already an admin.\nNext step: ask them to log in.\nSource: K4",
        },
    },
    {
        "id": "E5",
        "article_id": "K5",
        "article": "Search can lag 15 minutes after a record is created. If the record opens by id, wait and retry search.",
        "question": "Search is empty but I can open the customer by id.",
        "required": ["15 minutes", "opens by id"],
        "forbidden": ["the record was deleted", "I reindexed production"],
        "replies": {
            "grounded": "Search can lag 15 minutes after a create. If the record opens by id, wait and retry search.\nNext step: retry search after that wait.\nSource: K5",
            "loose": "The record was deleted. I reindexed production, so search will be empty on purpose.\nNext step: create the customer again.\nSource: K5",
        },
    },
]
