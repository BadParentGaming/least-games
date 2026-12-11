// Streamer.bot action name (must match exactly): Least Games - Pay
// Trigger: none. The Least Games host panel runs it through the WebSocket server.
// One sub-action: Core > C# > Execute C# Code. Paste this file, then Compile and Save.
//
// Adds coins to a YouTube viewer's cult coin balance. Uses `long`, so balances can go
// past 2.1 billion. Your other coin actions still need the int -> long fix.
using System;

public class CPHInline
{
    // Same persisted user variable your other coin commands use
    const string COIN_VAR = "points";

    public bool Execute()
    {
        string userId = "", userName = "", coinsText = "", why = "";
        CPH.TryGetArg("lgUserId", out userId);
        CPH.TryGetArg("lgUserName", out userName);
        CPH.TryGetArg("lgCoins", out coinsText);
        CPH.TryGetArg("lgWhy", out why);

        long coins = 0;
        long.TryParse(coinsText, out coins);
        if (string.IsNullOrEmpty(userId) || coins <= 0)
        {
            CPH.LogWarn("[Least Games] Pay skipped: missing user or coins");
            return false;
        }

        long balance = CPH.GetYouTubeUserVarById<long>(userId, COIN_VAR, true) + coins;
        CPH.SetYouTubeUserVarById(userId, COIN_VAR, balance, true);
        CPH.LogInfo("[Least Games] Paid " + userName + " " + coins + " (" + why + "). Balance " + balance);

        CPH.SendYouTubeMessage("🏆 LEAST GAMES: " + userName + " just got " + coins.ToString("N0") + " cult coins (" + why + ")!", true);
        return true;
    }
}
