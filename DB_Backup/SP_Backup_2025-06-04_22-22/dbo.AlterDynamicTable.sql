CREATE PROCEDURE [dbo].[AlterDynamicTable]

     @TableName NVARCHAR(128) ,--= 'Users Form',



	  @GridColumnInJsonFormat NVARCHAR(MAX),/*

	  [{"tableName": "griddemotest","columnName": "Mobile", "jointTableName": null,  "jointColumnName": null  },

	   {"tableName": "griddemotest","columnName": "LastName", "jointTableName": null, "jointColumnName": null  },

       {"tableName": "griddemotest","columnName": "RoleId", "jointTableName": "ApplicationRoles", "jointColumnName": "RoleName" },

       {"tableName": "griddemotest","columnName": "RoleId", "jointTableName": "ApplicationRoles", "jointColumnName": "RoleType" },

	 */



	 @ColumnsInJsonFormat NVARCHAR(MAX), /*='[

	{"columnName":"MiddleName9","dataType":"VARCHAR(MAX)"},

	{"columnName":"AadharId9","dataType":"INT"}]',*/

	

	@FormControlsJsonFormat NVARCHAR(MAX),/*='[

	{"columnName":"RoleName","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""},

	{"columnName":"RoleType","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""},

	{"columnName":"Role Description","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""}

	 ]'*/

	

	 @RefrenceColumnsInJsonFormat NVARCHAR(MAX),/* ='[

	{"relationFromColumnName":"AadharId9","relationTo":"aadhartable","relationToColumnName":"ID"}]',*/

	

	 @RefrenceColumnNamesInJsonFormat NVARCHAR(MAX), /*='[

		{"relationFromColumnName":"AadharId9" , "referenceColumnNamesForValues" : [{"tableName" : "aadhartable" ,"columnName" :"aadharName"},{"tableName" : "aadhartable" ,"columnName" :"aadharNumber"}]}

		]',*/

    @OutputMessage NVARCHAR(MAX) OUTPUT

AS

BEGIN



DECLARE @AlterTableScript NVARCHAR(MAX);

DECLARE @GetFormCode NVARCHAR(MAX);



DECLARE @ClientFormName Varchar(max) = @TableName;

SET @TableName = CONCAT('' , REPLACE(@TableName, ' ', ''))



DECLARE @ClientCode Varchar(max) = (Select [ClientCode] from [Client] where id=1001)

DECLARE @ClientName Varchar(max) = (Select [ClientName] from [Client] where id=1001)





SET @GetFormCode = (SELECT Top 1 FormCode FROM FormFieldsInformation WHERE  TableName= @TableName)



-- Initialize variables

SET @AlterTableScript = 'ALTER TABLE ' + QUOTENAME(@TableName) + ' ADD ';



-- Construct the column definitions from JSON input

SELECT  @AlterTableScript = @AlterTableScript + CHAR(13) + CHAR(10) +

                             QUOTENAME(JsonData.columnName) + ' ' + JsonData.type + ','

FROM 

    OPENJSON(@ColumnsInJsonFormat) WITH (

        columnName NVARCHAR(MAX) '$.columnName',

        type NVARCHAR(MAX) '$.dataType'

    ) AS JsonData;



-- Append additional columns like ID and RecordId

SET @AlterTableScript = LEFT(@AlterTableScript, LEN(@AlterTableScript) - 1) + '';



IF @RefrenceColumnsInJsonFormat IS NULL OR @RefrenceColumnsInJsonFormat = ''

BEGIN

    -- Remove the trailing comma and close the script

    SET @AlterTableScript = LEFT(@AlterTableScript, LEN(@AlterTableScript) - 1);

END

ELSE

BEGIN

    DECLARE @RelationsJson TABLE (

        relationFromColumnName NVARCHAR(MAX),

        relationTo NVARCHAR(MAX),

        relationToColumnName NVARCHAR(MAX)

    )                    

    -- Parse the JSON input and insert it into the table variable

    INSERT INTO @RelationsJson (relationFromColumnName, relationTo, relationToColumnName)

    SELECT 

        JSON_VALUE(value, '$.relationFromColumnName') AS relationFromColumnName,

        JSON_VALUE(value, '$.relationTo') AS relationTo,

        JSON_VALUE(value, '$.relationToColumnName') AS relationToColumnName

    FROM OPENJSON(@RefrenceColumnsInJsonFormat)

    

    -- Declare a variable to store the SQL statement

    DECLARE @query2 NVARCHAR(MAX) = ''

    

    -- Iterate through the parsed JSON data to construct the FOREIGN KEY statements

    SELECT @query2 = @query2 + ' ALTER TABLE ' + QUOTENAME(@TableName) + ' ADD CONSTRAINT FK_' + @TableName + '_' + relationFromColumnName + 

                     ' FOREIGN KEY (' + QUOTENAME(relationFromColumnName) + ') REFERENCES ' + QUOTENAME(relationTo) + '(' + QUOTENAME(relationToColumnName) + '); ' 

    FROM @RelationsJson

    

    SET @AlterTableScript = @AlterTableScript + '; ' + @query2;

END



DECLARE @FormControlJson TABLE (

		    columnName NVARCHAR(MAX),

		    controlType NVARCHAR(MAX), 

			validationType NVARCHAR(MAX),

			[required] bit,

			dropdownColumn NVARCHAR(MAX)

		)                    

		-- Parse the JSON input and insert it into the table variable

		INSERT INTO @FormControlJson (columnName, controlType,validationType,[required],dropdownColumn)

		SELECT 

		    JSON_VALUE(value, '$.columnName') AS columnName,

		    JSON_VALUE(value, '$.controlType') AS controlType,

			JSON_VALUE(value, '$.validationType') AS validationType,

			JSON_VALUE(value, '$.required') AS [required],

			JSON_VALUE(value, '$.dropdownColumn') AS dropdownColumn

		FROM OPENJSON(@FormControlsJsonFormat)



DECLARE @RefrenceColumnJson TABLE (

		    relationFromColumnName NVARCHAR(MAX),

		    referenceColumnNamesForValues NVARCHAR(MAX)                      

		)                    

		-- Parse the JSON input and insert it into the table variable

		INSERT INTO @RefrenceColumnJson (relationFromColumnName, referenceColumnNamesForValues)

		SELECT 

		    JSON_VALUE(value, '$.relationFromColumnName') AS relationFromColumnName,

		    JSON_QUERY(value, '$.referenceColumnNamesForValues') AS referenceColumnNamesForValues

		FROM OPENJSON(@RefrenceColumnNamesInJsonFormat)



PRINT @AlterTableScript -- Print the generated script for debugging





BEGIN TRY

              IF OBJECT_ID('tempdb..#OldTable') IS NOT NULL

					DROP TABLE #OldTable;



			  IF OBJECT_ID('tempdb..#NewTable') IS NOT NULL

			      DROP TABLE #NewTable;

			  

			  IF OBJECT_ID('tempdb..#AddedNewColumn') IS NOT NULL

			      DROP TABLE #AddedNewColumn;





	   SELECT Column_Name INTO #OldTable FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = @TableName;

    -- Execute the dynamic SQL statement

        EXEC sp_executesql @AlterTableScript ,  @OutputMessage OUTPUT



			 SELECT Column_Name INTO #NewTable FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME =@TableName;



			 SELECT  ROW_NUMBER() OVER (ORDER BY new.COLUMN_NAME) AS SRNO,

				new.Column_Name

				INTO 

				    #AddedNewColumn

				FROM 

				    #NewTable new

				LEFT JOIN 

				    #OldTable old

				ON 

				    new.COLUMN_NAME = old.COLUMN_NAME

				WHERE 

					 old.COLUMN_NAME IS NULL;

					-- Select * from #AddedNewColumn



				DECLARE @Counter int = 1 --(SELECT MAX(ORDINAL_POSITION)+1 from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME = @TableName) 



				DECLARE @GetColumnErrorMessage VARCHAR(MAX)= NULL

				DECLARE @GetRegxPattern VARCHAR(MAX)= NULL

				DECLARE @GetColumnValidationType VARCHAR(MAX)= NULL

				DECLARE @GetColumnRequired bit = 0;

				DECLARE @LoadDropdownColumnName VARCHAR(MAX)= NULL

				DECLARE @GetValueFormat VARCHAR(MAX)= NULL



				DECLARE @AddColumnCount int = (SELECT count(Column_Name) from #AddedNewColumn)

				

				while @Counter <= @AddColumnCount

				BEGIN

				DECLARE @AddedNewColumnName Varchar(MAX) = (SELECT Column_Name from #AddedNewColumn where SRNO = @Counter)



				DECLARE @AddedNewColumnDataType Varchar(MAX) = (SELECT DATA_TYPE from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME = @TableName AND COLUMN_NAME = @AddedNewColumnName)



				DECLARE @AddedNewColumnPosition int = (SELECT ORDINAL_POSITION from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME = @TableName AND COLUMN_NAME = @AddedNewColumnName)



				DECLARE @GetAttachedTableName VARCHAR(MAX) = NULL

		        SET @GetAttachedTableName = (SELECT relationTo FROM @RelationsJson WHERE  relationFromColumnName= @AddedNewColumnName)

		        

		        DECLARE @GetAttachedColumnName VARCHAR(MAX)= NULL

		        SET @GetAttachedColumnName = (SELECT relationToColumnName FROM @RelationsJson WHERE  relationFromColumnName= @AddedNewColumnName)

		

		        DECLARE @DetectFormControlUsingFieldName VARCHAR(MAX) = NULL

		        SET @DetectFormControlUsingFieldName = (SELECT controlType FROM @FormControlJson WHERE  columnName= @AddedNewColumnName)



                DECLARE @GetAttachedColumnNameReferenceJson VARCHAR(MAX)= NULL

		        SET @GetAttachedColumnNameReferenceJson = (SELECT referenceColumnNamesForValues FROM @RefrenceColumnJson WHERE  relationFromColumnName= @AddedNewColumnName)





				SET @GetColumnValidationType = (SELECT validationType FROM @FormControlJson WHERE  columnName= @AddedNewColumnName)   



				SET @GetRegxPattern = (SELECT [pattern] FROM ValidationPatterns WHERE  patternType = @GetColumnValidationType)  



				SET @GetColumnErrorMessage = (SELECT [errorMessage] FROM ValidationPatterns WHERE  patternType= @GetColumnValidationType)  



				SET @LoadDropdownColumnName = (SELECT dropdownColumn FROM @FormControlJson WHERE  columnName= @AddedNewColumnName)   



				SET @GetColumnRequired = (SELECT [required] FROM @FormControlJson WHERE  columnName= @AddedNewColumnName)   



				SET @GetValueFormat = (SELECT [valueFormat] FROM DataType WHERE  DataTypeName= @AddedNewColumnDataType)   

		        

		        INSERT INTO [dbo].[FormFieldsInformation] (

		            [ClientName],

		            [ClientFormName],

		            [TableName],

		            [FieldNumber],

		            [FieldName],

		            [FieldDataType],

		            [Label],

		            [AttachedTable],

		            [AttachedColumn],

		            [IsEnable],

		            [IsVisible],

		            [InGridView],

		            [PlaceHolder],

		            [RegxPattern],

		            [ErrorMessage],

		            [ControlType],

		            [ControlCSS],

					[GridLabel] ,

					[AttachedColumnNamesForValues] ,

		            [IsRequired],

		            [GridPosition],

		            [Field5],

					[PositionInForm] ,

					[Field7] ,

					[Field8] ,

					[Field9] ,

					[Field10],

		            [RecordID],

		            [ClientId],

		            [ClientCode],

		            [FormName],

		            [FormCode],

		            [IsActive],

		            [IsDeleted],

		            [CreatedBy],

		            [CreatedDate],

		            [UpdatedBy],

		            [UpdatedDate]

		        ) VALUES (

		            @ClientName,

		            @ClientFormName,

		            @TableName,

		            @AddedNewColumnPosition, -- FieldNumber

		            @AddedNewColumnName,

		            @AddedNewColumnDataType,

		            @AddedNewColumnName,

		            @GetAttachedTableName,

		            @GetAttachedColumnName,

		            1, -- IsEnable (bit value)

		            1, -- IsVisible (bit value)

		            1, -- InGridView (bit value)

		            @AddedNewColumnName,

		            @GetRegxPattern, -- RegxPattern

		            @GetColumnErrorMessage,

		            @DetectFormControlUsingFieldName,

		            'block w-full px-3 py-2 border-2 border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm',

		            @AddedNewColumnName,

		            @GetAttachedColumnNameReferenceJson,

		            @GetColumnRequired, -- Field3 is required or not

		            @AddedNewColumnPosition, -- Field4 Grid Column Position

		            @LoadDropdownColumnName, -- Field5 dropdown , checkbox , radio button values label

					@AddedNewColumnPosition,--'Field6 Value', Form Field position

		            @GetValueFormat,--'Field7 Value', -- angular pipe format

		            '',--'Field8 Value',

					'',--'Field9 Value',

		            '',--'Field10 Value',

		            NEWID(), -- RecordID (uniqueidentifier value)

		            1001, -- ClientId

		            @ClientCode,

		            @TableName,

		            @GetFormCode,--@concatenatedResult,

		            1, -- IsActive (bit value)

		            0, -- IsDeleted (bit value)

		            'Created By Value',

		            GETUTCDATE(), -- CreatedDate

		            'Updated By Value',

		            GETUTCDATE() -- UpdatedDate

		        );

        SET @Counter = @Counter + 1

    END



					DECLARE @GridColumnJson TABLE (

					SrNo int Primary Key Identity (1,1),

				    tableName NVARCHAR(MAX),

				    columnName NVARCHAR(MAX), 

					jointTableName NVARCHAR(MAX),

					jointColumnName NVARCHAR(MAX)

				)                    

				-- Parse the JSON input and insert it into the table variable

				INSERT INTO @GridColumnJson (tableName, columnName,jointTableName,jointColumnName)

				SELECT 

				    JSON_VALUE(value, '$.tableName') AS tableName,

				    JSON_VALUE(value, '$.columnName') AS columnName,

					JSON_VALUE(value, '$.jointTableName') AS jointTableName,

					JSON_VALUE(value, '$.jointColumnName') AS jointColumnName

				FROM OPENJSON(@GridColumnInJsonFormat)



				DECLARE @RowCount int = (SELECT MAX(SrNo) FROM @GridColumnJson)   



				SET @Counter = 1

				WHILE @Counter <= @RowCount

				BEGIN



					DECLARE @GridFormName VARCHAR(MAX) = (SELECT tableName FROM @GridColumnJson WHERE  SrNo= @Counter) 



					DECLARE @GridColumnnName VARCHAR(MAX) = (SELECT columnName FROM @GridColumnJson WHERE  SrNo= @Counter)   



					DECLARE @GridJointTableName VARCHAR(MAX) = (SELECT jointTableName FROM @GridColumnJson WHERE  SrNo = @Counter) 



					DECLARE @GridJointColumnName VARCHAR(MAX) = (SELECT jointColumnName FROM @GridColumnJson WHERE  SrNo= @Counter)



					DECLARE @ColumnNameDataType VARCHAR(MAX) = (Select DATA_TYPE from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME in(@TableName)  and COLUMN_NAME = @GridJointColumnName) 

					IF @ColumnNameDataType is null 

					BEGIN

					  SET @ColumnNameDataType = (Select DATA_TYPE from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME in(@GridJointTableName)  and COLUMN_NAME = @GridJointColumnName) 

					END



					DECLARE @GetColumnPipePattern VARCHAR(MAX) = (Select [valueFormat] from DataType where  DataTypeName = @ColumnNameDataType )   



					



					--DECLARE @GetColumnErrorMessage = (SELECT [errorMessage] FROM ValidationPatterns WHERE  patternType= @GetColumnValidationType)



					INSERT INTO FormGridTable (

							[FormName] ,

							[TableName] ,

							[FieldName] ,

							[JointTableName] ,

							[JointColumName] ,

							[GridVisible] ,

							[PipeName] ,

							[PipePattern] ,

							[GridField1] ,

							[GridField2] ,

							[GridField3] ,

							[GridField4] ,

							[GridField5] ,

							[GridField6] ,

							[GridField7] ,

							[GridField8] ,

							[GridField9] ,

							[GridField10] 

						) VALUES (

						    @GridFormName, 

						    @GridFormName, 

						    @GridColumnnName, 

							@GridJointTableName,

							@GridJointColumnName,

						    1,  -- TRUE for GridVisible

						    NULL,--N'PipeName1', 

						    @GetColumnPipePattern,--N'PipePattern1', 

						    @ColumnNameDataType,--N'GridField1',  -- Field Data Type

						    @Counter,--N'GridField2', --Grid Position

						    NULL,--N'GridField3', 

						    NULL,--N'GridField4', 

						    NULL,--N'GridField5', 

						    NULL,--N'GridField6', 

						    NULL,--N'GridField7', 

						    NULL,--N'GridField8', 

						    NULL,--N'GridField9', 

						    NULL--N'GridField10'

						);



				  SET @Counter = @Counter + 1

				END		



    

			SET @OutputMessage = 'Success : Table ' + @TableName + ' has been updated successfully.'

		END TRY

		BEGIN CATCH

		    SET @OutputMessage = 'Error :' + ERROR_MESSAGE()

		END CATCH



PRINT @OutputMessage

END







--select * from FormFieldsInformation where TableName='SandeepJointForm'
GO

