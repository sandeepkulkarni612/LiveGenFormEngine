

CREATE PROCEDURE [dbo].[EmailJobStatusData]

    @TransType NVARCHAR(128),

    @EmailId NVARCHAR(128) = NULL,

    @RecordId UNIQUEIDENTIFIER = NULL,

    @Status NVARCHAR(128) = NULL,

    @RetryCount INT = NULL,

    @OutputMessage NVARCHAR(255) OUTPUT

AS

BEGIN

    SET NOCOUNT ON;



    -- Declare a variable to store the number of affected rows

    DECLARE @RowsAffected INT;



    IF @TransType = 'Get-Send-Email' 

    BEGIN

        -- Return the top 1 pending email job as a table

        SELECT TOP 1 [RecipientEmail], [Subject], [EmailContent], [RetryCount], [RecordId], [Status] ,[FileAttachmentLink], [EmailCC], [EmailBCC] FROM EmailJobs  

		WHERE [Status] = 'Pending'

		ORDER BY  [CreatedAt], [ScheduledTime], [SentTime] desc;



        RETURN; -- Exit the procedure after returning the result set

    END



	IF @TransType = 'Send-Job-RecordId' 

    BEGIN

        -- Update status, retry count, and scheduled time based on RecordId

        UPDATE EmailJobs  SET [SentTime] = GETUTCDATE(), [RetryCount] = @RetryCount , 

		[Status] = @Status,  

		[EmailCCstatus] = CASE WHEN [EmailCC] IS NOT NULL THEN @Status ELSE NULL END, 

		[EmailBCCStatus] = CASE WHEN [EmailBCC] IS NOT NULL THEN @Status ELSE NULL END   WHERE RecordId = @RecordId;

    END



    IF @TransType = 'Get-Processed-Email' 

    BEGIN

        -- Return the top 1 processing email job as a table

        SELECT TOP 1 

            [RecipientEmail], [Subject], [EmailContent], [RetryCount], [RecordId], [Status], [FileAttachmentLink], [EmailCC], [EmailBCC] FROM EmailJobs 

			WHERE [Status] = 'Processing' OR [EmailCCstatus] = 'Processing' OR [EmailBCCStatus] = 'Processing'

			ORDER BY  [CreatedAt], [ScheduledTime], [SentTime] desc;



        RETURN; -- Exit the procedure after returning the result set

    END



	IF @TransType = 'Update-Delivered-Email' 

    BEGIN

        -- Update status to 'Delivered' based on EmailId

        UPDATE EmailJobs  SET [Status] = @Status, [LastRunTime] = GETUTCDATE()  WHERE [RecipientEmail]  = @EmailId AND [RecordID] = @RecordId AND [Status] = 'Processing';

    END



	IF @TransType = 'Update-Delivered-Email-CC' 

    BEGIN

        -- Update status to 'Delivered' based on EmailId

         UPDATE EmailJobs  SET [EmailCCstatus] = @Status, [LastRunTime] = GETUTCDATE()  WHERE  [RecipientEmail] = @EmailId AND [RecordID] = @RecordId AND [EmailCCstatus] = 'Processing';

		 --UPDATE EmailJobs  SET [EmailCCstatus] = @Status, [LastRunTime] = GETUTCDATE()  WHERE  [RecipientEmail] = 'sandeepkulkarni4u777@rediffmail.com' AND [RecordID] = '166ee946-8ea3-46f6-a291-1b3a3ba30e29' AND [EmailCCstatus] = 'Processing';

		-- select * from EmailJobs WHERE  [EmailCC] = 'sandeepkulkarni4u777@rediffmail.com' AND [RecordID] = '166ee946-8ea3-46f6-a291-1b3a3ba30e29' AND [EmailCCstatus] = 'Processing';

    END



	IF @TransType = 'Update-Delivered-Email-BCC' 

    BEGIN

        -- Update status to 'Delivered' based on EmailId

        UPDATE EmailJobs  SET [EmailBCCStatus] = @Status, [LastRunTime] = GETUTCDATE()  WHERE  [RecipientEmail] = @EmailId AND [RecordID] = @RecordId AND [EmailBCCStatus] = 'Processing';

    END



	IF @TransType = 'Get-Send-Email-Info-To-Status-Update-Failed' 

    BEGIN

        -- Return the top 1 pending email job as a table

        SELECT  [RecipientEmail], [Subject], [EmailContent], [RetryCount], [RecordId], [Status] ,[FileAttachmentLink], [EmailCC], [EmailBCC] FROM EmailJobs  

		WHERE ([RecipientEmail] = @EmailId OR [EmailCC] = @EmailId OR  [EmailBCC] = @EmailId) ORDER BY  [CreatedAt], [ScheduledTime], [SentTime] desc;



        RETURN; -- Exit the procedure after returning the result set

    END



	   



	IF @TransType = 'Update-Bounce-Email' 

    BEGIN

        -- Update status to the provided value if current status is 'Processing'

        UPDATE EmailJobs  SET [Status] = @Status, [LastRunTime] = GETUTCDATE() WHERE [RecipientEmail] = @EmailId AND [RecordID] = @RecordId;



		IF EXISTS (SELECT RecordId FROM UserRegistration WHERE  Email = @EmailId)

		BEGIN

		     DELETE FROM UserRegistration  WHERE Email = @EmailId

		END



		--select * from EmailJobs where RecipientEmail = 'sandeep.kulkarni@qubesense.com' 

    END



	IF @TransType = 'Update-Bounce-Email-CC' 

    BEGIN

        -- Update status to the provided value if current status is 'Processing'

        UPDATE EmailJobs  SET [EmailCCstatus] = @Status, [LastRunTime] = GETUTCDATE() WHERE [RecipientEmail] = @EmailId AND [RecordID] = @RecordId;

    END



	IF @TransType = 'Update-Bounce-Email-BCC' 

    BEGIN

        -- Update status to the provided value if current status is 'Processing'

        UPDATE EmailJobs  SET [EmailBCCstatus] = @Status, [LastRunTime] = GETUTCDATE() WHERE [RecipientEmail] = @EmailId AND [RecordID] = @RecordId;

    END

	   

	--IF @TransType = 'Get-Processed-Email-CC' 

 --   BEGIN

 --       -- Return the top 1 processing email job as a table

 --       SELECT TOP 1 

 --           [RecipientEmail], [Subject], [EmailContent], [RetryCount], [RecordId], [Status], [FileAttachmentLink], [EmailCC] FROM EmailJobs WHERE [EmailCCstatus] = 'Processing';



 --       RETURN; -- Exit the procedure after returning the result set

 --   END



	IF @TransType = 'Update-Final-Status' 

    BEGIN

        -- Update status to 'Delivered' based on EmailId

        UPDATE EmailJobs  SET [FinalStatus] = @Status, [LastRunTime] = GETUTCDATE()  WHERE  [RecipientEmail] = @EmailId AND [RecordID] = @RecordId;

    END







   



    -- Get the number of affected rows

    SET @RowsAffected =  @@ROWCOUNT;



    ---- Set the output message based on the result

    IF @RowsAffected > 0

    BEGIN

        SET @OutputMessage = CAST(@RowsAffected AS NVARCHAR(10)) + ' row(s) updated.';

    END

    ELSE

    BEGIN

        SET @OutputMessage = 'No rows were updated.';

    END



    RETURN @RowsAffected; -- Return the number of rows affected

END;





GO

